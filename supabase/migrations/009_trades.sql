-- =====================================================================
-- Hot Wheels Garage - trade offers between friends
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 007_friend_garage.sql.
--
-- - Offer some of your cars for some of a friend's. They accept, decline or counter.
-- - You can only ask for cars a friend shares with you, and only offer cars you own.
-- - Offers keep a copy of each car's public details (never what you paid, or your notes).
-- - Trades are swapped in person. Once BOTH people say it's done, the cars change garages.
-- - Nobody can write to these tables directly: everything goes through the functions below.
-- =====================================================================

create table if not exists public.trades (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  status      text not null default 'pending'
              check (status in ('pending', 'accepted', 'declined', 'cancelled', 'countered', 'done')),
  message     text check (char_length(message) <= 300),
  is_counter  boolean not null default false,
  from_done   boolean not null default false,
  to_done     boolean not null default false,
  unseen_by   uuid,  -- who has news to look at
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (from_user <> to_user)
);
create index if not exists trades_from_idx on public.trades (from_user, status);
create index if not exists trades_to_idx on public.trades (to_user, status);

create table if not exists public.trade_items (
  id            uuid primary key default gen_random_uuid(),
  trade_id      uuid not null references public.trades (id) on delete cascade,
  owner         uuid not null references public.profiles (id) on delete cascade, -- who is giving it
  car_id        uuid references public.cars (id) on delete set null,
  name          text not null,
  series        text,
  year          int,
  case_letter   text,
  toy_number    text,
  colour        text,
  type          text not null,
  condition     text not null,
  photo_url     text,
  image_source  text not null,
  wiki_url      text,
  unique (trade_id, car_id)
);
create index if not exists trade_items_car_idx on public.trade_items (car_id);

alter table public.trades enable row level security;
alter table public.trade_items enable row level security;
revoke all on public.trades, public.trade_items from anon, authenticated;
grant select on public.trades, public.trade_items to authenticated;

drop policy if exists "Own trades" on public.trades;
create policy "Own trades" on public.trades
  for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

drop policy if exists "Items in own trades" on public.trade_items;
create policy "Items in own trades" on public.trade_items
  for select to authenticated
  using (exists (select 1 from public.trades t where t.id = trade_id and (select auth.uid()) in (t.from_user, t.to_user)));

-- ---------- helpers (only used by the functions below, not callable by users) ----------

create or replace function public.trade_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and least(f.requester, f.addressee) = least(a, b)
      and greatest(f.requester, f.addressee) = greatest(a, b)
  );
$$;

-- Does this car's owner share it with friends? Same rule as friend_garage()
create or replace function public.trade_car_shared(car uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.cars c join public.profiles p on p.id = c.user_id
    where c.id = car and c.quantity > 0
      and (
        (c.status in ('for_trade', 'for_sale') and (p.share_listed or p.share_collection))
        or (c.status = 'in_collection' and p.share_collection)
      )
  );
$$;

-- "Mazda RX-7" and "mazda rx7" are the same car
create or replace function public.trade_car_key(name text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(normalize(lower(name), NFD), '[^a-z0-9]', '', 'g');
$$;

-- Are all the cars in a trade still there, and not promised in another agreed trade? Locks them while checking.
create or replace function public.trade_available(trade uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.cars c
  where c.id in (select i.car_id from public.trade_items i where i.trade_id = trade)
  order by c.id
  for update;

  return not exists (
    select 1 from public.trade_items i
    left join public.cars c on c.id = i.car_id and c.user_id = i.owner and c.status <> 'sold'
    where i.trade_id = trade
      and coalesce(c.quantity, 0) <= (
        select count(*) from public.trade_items o
        join public.trades t on t.id = o.trade_id
        where o.car_id = i.car_id and t.status = 'accepted' and t.id <> trade
      )
  );
end;
$$;

-- ---------- what the app calls ----------

-- Offer a trade, or answer an offer with a different one (counter_to). Returns what happened:
-- 'sent' | 'not_friends' | 'invalid' | 'unavailable' | 'gone' | 'limit'
create or replace function public.propose_trade(name text, gives uuid[], wants uuid[], note text default null, counter_to uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid;
  new_trade uuid;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  gives := array(select distinct u from unnest(gives) u where u is not null);
  wants := array(select distinct u from unnest(wants) u where u is not null);
  if cardinality(gives) not between 1 and 10 or cardinality(wants) not between 1 and 10 then
    return 'invalid';
  end if;

  select p.id into them from public.profiles p where p.username = lower(trim(leading '@' from trim(propose_trade.name)));
  if them is null or them = me or not public.trade_are_friends(me, them) then
    return 'not_friends';
  end if;

  if counter_to is not null then
    perform 1 from public.trades t
    where t.id = counter_to and t.from_user = them and t.to_user = me and t.status = 'pending'
    for update;
    if not found then
      return 'gone';
    end if;
  elsif (select count(*) from public.trades t where t.from_user = me and t.to_user = them and t.status = 'pending') >= 10 then
    return 'limit';
  end if;

  -- Mine to give, theirs to give; theirs must be shared with me or already part of the offer I'm answering
  if (select count(*) from public.cars c where c.id = any (gives) and c.user_id = me and c.status <> 'sold' and c.quantity > 0)
       <> cardinality(gives)
     or (
       select count(*) from public.cars c
       where c.id = any (wants) and c.user_id = them and c.status <> 'sold' and c.quantity > 0
         and (
           public.trade_car_shared(c.id)
           or exists (select 1 from public.trade_items i where i.trade_id = counter_to and i.car_id = c.id)
         )
     ) <> cardinality(wants) then
    return 'unavailable';
  end if;

  if counter_to is not null then
    update public.trades set status = 'countered', unseen_by = null, updated_at = now() where id = counter_to;
  end if;

  insert into public.trades (from_user, to_user, message, is_counter, unseen_by)
  values (me, them, nullif(left(trim(note), 300), ''), counter_to is not null, them)
  returning id into new_trade;

  insert into public.trade_items (trade_id, owner, car_id, name, series, year, case_letter, toy_number, colour,
                                  type, condition, photo_url, image_source, wiki_url)
  select new_trade, c.user_id, c.id, c.name, c.series, c.year, c.case_letter, c.toy_number, c.colour,
         c.type, c.condition, c.photo_url, c.image_source, c.wiki_url
  from public.cars c
  where c.id = any (gives || wants);

  return 'sent';
end;
$$;

-- Answer or move a trade along. answer: 'accept' | 'decline' | 'cancel' | 'done'. Returns what happened:
-- 'accepted' | 'declined' | 'cancelled' | 'waiting' (you're done, they aren't yet) | 'done' (cars moved)
-- | 'gone' | 'not_friends' | 'unavailable'
create or replace function public.answer_trade(trade uuid, answer text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  t public.trades;
  them uuid;
  mine boolean;
begin
  select * into t from public.trades where id = trade and me in (from_user, to_user) for update;
  if not found then
    return 'gone';
  end if;
  mine := t.from_user = me;
  them := case when mine then t.to_user else t.from_user end;

  if answer = 'accept' and t.status = 'pending' and not mine then
    if not public.trade_are_friends(me, them) then
      return 'not_friends';
    end if;
    if not public.trade_available(trade) then
      return 'unavailable';
    end if;
    update public.trades set status = 'accepted', unseen_by = them, updated_at = now() where id = trade;
    return 'accepted';
  end if;

  if answer = 'decline' and t.status = 'pending' and not mine then
    update public.trades set status = 'declined', unseen_by = them, updated_at = now() where id = trade;
    return 'declined';
  end if;

  -- Take back your own offer, or call off an agreed trade (either person)
  if answer = 'cancel' and ((t.status = 'pending' and mine) or t.status = 'accepted') then
    update public.trades
    set status = 'cancelled', unseen_by = case when t.status = 'accepted' then them end, updated_at = now()
    where id = trade;
    return 'cancelled';
  end if;

  if answer = 'done' and t.status = 'accepted' then
    -- First one to say so: wait for the other
    if not (case when mine then t.to_done else t.from_done end) then
      update public.trades
      set from_done = from_done or mine, to_done = to_done or not mine, unseen_by = them, updated_at = now()
      where id = trade;
      return 'waiting';
    end if;

    if not public.trade_available(trade) then
      return 'unavailable';
    end if;

    -- Both said so: each car goes into the other person's garage...
    insert into public.cars (user_id, name, series, year, case_letter, toy_number, colour, type, condition,
                             photo_url, image_source, wiki_url, notes)
    select case when i.owner = t.from_user then t.to_user else t.from_user end,
           i.name, i.series, i.year, i.case_letter, i.toy_number, i.colour, i.type, i.condition,
           i.photo_url, i.image_source, i.wiki_url,
           'Traded with @' || p.username || ' on ' || to_char(now(), 'YYYY-MM-DD')
    from public.trade_items i join public.profiles p on p.id = i.owner
    where i.trade_id = trade;

    -- ...and leaves its old one. Remove the only ones first, so a car going from 2 to 1 isn't removed too.
    delete from public.cars c
    using public.trade_items i
    where i.trade_id = trade and c.id = i.car_id and c.quantity = 1;

    update public.cars c set quantity = c.quantity - 1
    from public.trade_items i
    where i.trade_id = trade and c.id = i.car_id and c.quantity > 1;

    -- Tick them off the new owner's wishlist
    update public.wishlist w set found = true
    from public.trade_items i
    where i.trade_id = trade and not w.found
      and w.user_id = case when i.owner = t.from_user then t.to_user else t.from_user end
      and public.trade_car_key(w.name) = public.trade_car_key(i.name)
      and (w.year is null or i.year is null or w.year = i.year);

    update public.trades set status = 'done', from_done = true, to_done = true, unseen_by = them, updated_at = now()
    where id = trade;
    return 'done';
  end if;

  return 'gone';
end;
$$;

-- Your offers and trades, newest first: everything open, plus the last 20 finished ones
create or replace function public.my_trades()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select t.*, t.from_user = auth.uid() as is_mine,
      row_number() over (partition by t.status in ('pending', 'accepted') order by t.updated_at desc) as n
    from public.trades t
    where auth.uid() in (t.from_user, t.to_user) and t.status <> 'countered'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'mine', m.is_mine, 'status', m.status, 'message', m.message, 'is_counter', m.is_counter,
    'updated_at', m.updated_at,
    'i_done', case when m.is_mine then m.from_done else m.to_done end,
    'they_done', case when m.is_mine then m.to_done else m.from_done end,
    'username', p.username, 'avatar', p.avatar, 'avatar_url', case when p.avatar is null then p.avatar_url end,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'car_id', i.car_id, 'give', i.owner = auth.uid(), 'name', i.name, 'series', i.series, 'year', i.year,
        'case_letter', i.case_letter, 'type', i.type, 'condition', i.condition, 'photo_url', i.photo_url
      ) order by i.name), '[]'::jsonb)
      from public.trade_items i where i.trade_id = m.id
    )
  ) order by m.updated_at desc), '[]'::jsonb)
  from mine m
  join public.profiles p on p.id = case when m.is_mine then m.to_user else m.from_user end
  where m.status in ('pending', 'accepted') or m.n <= 20;
$$;

-- The badge in the menu: offers to answer, plus news you haven't seen
create or replace function public.trade_badge()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.trades t
  where auth.uid() in (t.from_user, t.to_user)
    and t.status <> 'countered'
    and (t.unseen_by = auth.uid() or (t.to_user = auth.uid() and t.status = 'pending'));
$$;

create or replace function public.mark_trades_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.trades set unseen_by = null where unseen_by = auth.uid();
$$;

-- Friends with a car on your wishlist, or hunting for one you have. Only what they share.
create or replace function public.trade_matches()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with friends as (
    select p.* from public.friendships f
    join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee) and p.username is not null
  ),
  found as (
    select fr.id, true as theirs, c.id as car_id, c.name
    from friends fr
    join public.cars c on c.user_id = fr.id and public.trade_car_shared(c.id)
    where exists (
      select 1 from public.wishlist w
      where w.user_id = auth.uid() and not w.found
        and public.trade_car_key(w.name) = public.trade_car_key(c.name)
        and (w.year is null or c.year is null or w.year = c.year)
    )
    union all
    select fr.id, false, c.id, c.name
    from friends fr
    join public.cars c on c.user_id = auth.uid() and c.status <> 'sold' and c.quantity > 0
    where fr.share_wishlist and exists (
      select 1 from public.wishlist w
      where w.user_id = fr.id and not w.found
        and public.trade_car_key(w.name) = public.trade_car_key(c.name)
        and (w.year is null or c.year is null or w.year = c.year)
    )
  ),
  people as (
    select fr.id, fr.username, fr.avatar, case when fr.avatar is null then fr.avatar_url end as avatar_url,
      (select jsonb_agg(jsonb_build_object('id', x.car_id, 'name', x.name) order by x.name) from found x where x.id = fr.id and x.theirs) as they_have,
      (select jsonb_agg(jsonb_build_object('id', x.car_id, 'name', x.name) order by x.name) from found x where x.id = fr.id and not x.theirs) as they_want
    from friends fr
    where exists (select 1 from found x where x.id = fr.id)
    -- Swaps that work both ways first
    order by (select count(distinct x.theirs) from found x where x.id = fr.id) desc, fr.username
    limit 20
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'username', username, 'avatar', avatar, 'avatar_url', avatar_url,
    'they_have', coalesce(they_have, '[]'::jsonb), 'they_want', coalesce(they_want, '[]'::jsonb)
  )), '[]'::jsonb)
  from people;
$$;

-- Unfriending takes back any open offers between the two. Agreed trades stay until done or called off.
create or replace function public.close_offers_on_unfriend()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'accepted' then
    update public.trades set status = 'cancelled', unseen_by = null, updated_at = now()
    where status = 'pending'
      and least(from_user, to_user) = least(old.requester, old.addressee)
      and greatest(from_user, to_user) = greatest(old.requester, old.addressee);
  end if;
  return null;
end;
$$;
drop trigger if exists friendships_close_offers on public.friendships;
create trigger friendships_close_offers after delete on public.friendships
  for each row execute function public.close_offers_on_unfriend();

do $$
declare fn text;
begin
  foreach fn in array array[
    'trade_are_friends(uuid, uuid)', 'trade_car_shared(uuid)', 'trade_car_key(text)', 'trade_available(uuid)', 'close_offers_on_unfriend()'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array[
    'propose_trade(text, uuid[], uuid[], text, uuid)', 'answer_trade(uuid, text)', 'my_trades()', 'trade_badge()',
    'mark_trades_seen()', 'trade_matches()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
