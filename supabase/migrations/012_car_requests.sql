-- =====================================================================
-- Hot Wheels Garage - ask your friends for a car
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 011_block_report.sql.
-- If you ever re-run an older script, run this one again afterwards.
--
-- - Post a car you're looking for. Only friends you've accepted see it, for 30 days. At most 5 at a time.
-- - A friend who has it offers theirs. You pick what to give for it, and that's a normal trade offer:
--   nothing changes garages until they accept and you've both said you swapped.
-- - An offer shows you that one car's public details, even if they don't share their garage.
--   Never what they paid, or their notes.
-- - Blocking or removing a friend hides requests and takes back offers between you.
-- - Nobody can reach these tables directly: everything goes through the functions below.
-- =====================================================================

create table if not exists public.car_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  series      text check (char_length(series) <= 120),
  year        int check (year between 1968 and 2100),
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now()
);
create index if not exists car_requests_user_idx on public.car_requests (user_id, created_at);

create table if not exists public.request_offers (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.car_requests (id) on delete cascade,
  from_user   uuid not null references public.profiles (id) on delete cascade,
  car_id      uuid not null references public.cars (id) on delete cascade,
  passed      boolean not null default false, -- the person asking said no thanks
  created_at  timestamptz not null default now(),
  unique (request_id, from_user) -- one car per friend
);
create index if not exists request_offers_from_idx on public.request_offers (from_user);
create index if not exists request_offers_car_idx on public.request_offers (car_id);

alter table public.car_requests enable row level security; -- no policies on purpose
alter table public.request_offers enable row level security;
revoke all on public.car_requests, public.request_offers from anon, authenticated;

-- ---------- helpers (only used by the functions below, not callable by users) ----------

-- Offers that still count: the request is open, they're still friends, and the car is still there
create or replace function public.live_offers()
returns table (id uuid, request_id uuid, owner uuid, from_user uuid, car_id uuid, passed boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.request_id, r.user_id, o.from_user, o.car_id, o.passed, o.created_at
  from public.request_offers o
  join public.car_requests r on r.id = o.request_id and r.created_at > now() - interval '30 days'
  join public.cars c on c.id = o.car_id and c.user_id = o.from_user and c.status <> 'sold' and c.quantity > 0
  where auth.uid() in (r.user_id, o.from_user) and public.trade_are_friends(r.user_id, o.from_user);
$$;

-- ---------- what the app calls ----------

-- 'asked' | 'already' | 'limit' | 'invalid' | 'no_username'
create or replace function public.ask_for_car(name text, series text default null, year int default null, note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  car text := trim(ask_for_car.name);
  line text := nullif(trim(ask_for_car.series), '');
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.username is not null) then
    return 'no_username';
  end if;
  if car is null or char_length(car) not between 1 and 120 or char_length(line) > 120
     or ask_for_car.year not between 1968 and 2100 then
    return 'invalid';
  end if;

  -- One at a time per person, so the limit can't be raced
  perform pg_advisory_xact_lock(hashtextextended('ask' || me::text, 0));
  delete from public.car_requests r where r.user_id = me and r.created_at <= now() - interval '30 days';
  if exists (
    select 1 from public.car_requests r
    where r.user_id = me and lower(r.name) = lower(car) and r.year is not distinct from ask_for_car.year
  ) then
    return 'already';
  end if;
  if (select count(*) from public.car_requests r where r.user_id = me) >= 5 then
    return 'limit';
  end if;

  insert into public.car_requests (user_id, name, series, year, note)
  values (me, car, line, ask_for_car.year, nullif(left(trim(ask_for_car.note), 200), ''));
  return 'asked';
end;
$$;

-- Stop looking. Offers for it go too.
create or replace function public.remove_request(request uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.car_requests where id = request and user_id = auth.uid();
$$;

-- Offer one of your cars for a friend's request, or change which one.
-- 'offered' | 'gone' (no such request for you) | 'unavailable' (not your car) | 'passed' (they said no thanks)
create or replace function public.offer_car(request uuid, car uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select r.user_id into them from public.car_requests r where r.id = request and r.created_at > now() - interval '30 days';
  if them is null then
    return 'gone';
  end if;
  perform public.lock_pair(me, them); -- so an offer can't slip in while they're blocking you
  if not public.trade_are_friends(me, them) then
    return 'gone'; -- also your own request: you aren't your own friend
  end if;
  if not exists (select 1 from public.cars c where c.id = car and c.user_id = me and c.status <> 'sold' and c.quantity > 0) then
    return 'unavailable';
  end if;
  insert into public.request_offers as o (request_id, from_user, car_id) values (request, me, car)
  on conflict on constraint request_offers_request_id_from_user_key do update set car_id = excluded.car_id where not o.passed;
  return case when found then 'offered' else 'passed' end;
exception when foreign_key_violation then
  return 'gone'; -- the request or car was removed at that very moment
end;
$$;

-- An offer they passed on stays, so it can't be sent again and again
create or replace function public.take_back_offer(request uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.request_offers where request_id = request and from_user = auth.uid() and not passed;
$$;

-- No thanks to an offer for your request
create or replace function public.pass_offer(offer uuid)
returns void language sql security definer set search_path = '' as $$
  update public.request_offers o set passed = true
  from public.car_requests r
  where o.id = offer and r.id = o.request_id and r.user_id = auth.uid();
$$;

-- {mine: your requests with the offers for them, friends: what your friends are looking for}
-- matches: your cars that look like the one they want
create or replace function public.my_requests()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with live as (select * from public.live_offers()),
  theirs as (
    select r.*, p.username, p.avatar, case when p.avatar is null then p.avatar_url end as avatar_url
    from public.car_requests r
    join public.profiles p on p.id = r.user_id and p.username is not null
    where r.user_id <> auth.uid() and r.created_at > now() - interval '30 days'
      and public.trade_are_friends(auth.uid(), r.user_id)
    order by r.created_at desc
    limit 50
  )
  select jsonb_build_object(
    'mine', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name, 'series', r.series, 'year', r.year, 'note', r.note, 'created_at', r.created_at,
        'offers', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', o.id, 'username', p.username, 'avatar', p.avatar, 'avatar_url', case when p.avatar is null then p.avatar_url end,
            'car', jsonb_build_object('id', c.id, 'name', c.name, 'series', c.series, 'year', c.year, 'case_letter', c.case_letter,
              'type', c.type, 'condition', c.condition, 'photo_url', c.photo_url)
          ) order by o.created_at), '[]'::jsonb)
          from live o
          join public.cars c on c.id = o.car_id
          join public.profiles p on p.id = o.from_user and p.username is not null
          where o.request_id = r.id and not o.passed
        )
      ) order by r.created_at desc), '[]'::jsonb)
      from public.car_requests r
      where r.user_id = auth.uid() and r.created_at > now() - interval '30 days'
    ),
    'friends', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'username', t.username, 'avatar', t.avatar, 'avatar_url', t.avatar_url,
        'name', t.name, 'series', t.series, 'year', t.year, 'note', t.note, 'created_at', t.created_at,
        'matches', (
          select coalesce(jsonb_agg(c.id), '[]'::jsonb) from public.cars c
          where c.user_id = auth.uid() and c.status <> 'sold' and c.quantity > 0
            and public.trade_car_key(c.name) <> '' and public.trade_car_key(c.name) = public.trade_car_key(t.name)
            and (t.year is null or c.year is null or t.year = c.year)
        ),
        'offered', (
          select jsonb_build_object('car_id', c.id, 'name', c.name, 'passed', o.passed)
          from live o join public.cars c on c.id = o.car_id
          where o.request_id = t.id and o.from_user = auth.uid()
        )
      ) order by t.created_at desc), '[]'::jsonb)
      from theirs t
    )
  )
  where auth.uid() is not null;
$$;

-- ---------- keeping requests tidy ----------

-- No longer friends (also when one blocks the other): offers between the two are taken back
create or replace function public.close_requests_on_unfriend()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.request_offers o using public.car_requests r
  where r.id = o.request_id
    and ((r.user_id = old.requester and o.from_user = old.addressee) or (r.user_id = old.addressee and o.from_user = old.requester));
  return null;
end;
$$;
drop trigger if exists friendships_close_requests on public.friendships;
create trigger friendships_close_requests after delete on public.friendships
  for each row execute function public.close_requests_on_unfriend();

-- Got the car in a trade: stop asking for it
create or replace function public.close_requests_on_trade()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.car_requests r using public.trade_items i
  where i.trade_id = new.id
    and r.user_id = case when i.owner = new.from_user then new.to_user else new.from_user end
    and public.trade_car_key(r.name) <> '' and public.trade_car_key(r.name) = public.trade_car_key(i.name)
    and (r.year is null or i.year is null or r.year = i.year);
  return null;
end;
$$;
drop trigger if exists trades_close_requests on public.trades;
create trigger trades_close_requests after update on public.trades
  for each row when (new.status = 'done' and old.status <> 'done') execute function public.close_requests_on_trade();

-- ---------- existing functions, now knowing about requests ----------

-- As in 009, plus: you can ask for a car its owner offered for your request, even if they don't share it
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
           or exists (
             select 1 from public.request_offers o join public.car_requests r on r.id = o.request_id
             where o.car_id = c.id and o.from_user = them and r.user_id = me and not o.passed
               and r.created_at > now() - interval '30 days'
           )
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

  -- What they offered for my request is now part of this trade
  delete from public.request_offers o using public.car_requests r
  where r.id = o.request_id and r.user_id = me and o.from_user = them and o.car_id = any (wants);

  return 'sent';
end;
$$;

-- As in 011, plus offers for your requests
create or replace function public.trade_badge()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.trades t
  where auth.uid() in (t.from_user, t.to_user)
    and t.status <> 'countered'
    and (t.unseen_by = auth.uid() or (t.to_user = auth.uid() and t.status = 'pending'))
    and not public.has_blocked(auth.uid(), case when t.from_user = auth.uid() then t.to_user else t.from_user end))::integer
    + (select count(*) from public.live_offers() o where o.owner = auth.uid() and not o.passed)::integer;
$$;

-- As in 011, plus what they're asking for, if you're friends
create or replace function public.report_user(name text, reason text, details text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid := public.person_named(name);
begin
  if them is null then
    return 'not_found';
  end if;
  if them = me then
    return 'self';
  end if;
  if reason is null or reason not in ('rude', 'scam', 'spam', 'name', 'underage', 'other') then
    return 'invalid';
  end if;

  -- One report at a time per person, so the checks below can't be raced
  perform pg_advisory_xact_lock(hashtextextended('report' || me::text, 0));
  if exists (select 1 from public.reports r where r.reporter = me and r.reported = them and r.status = 'open') then
    return 'already';
  end if;
  if (select count(*) from public.reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 10 then
    return 'limit';
  end if;

  insert into public.reports (reporter, reported, reason, details, seen)
  select me, them, report_user.reason, nullif(left(trim(report_user.details), 500), ''),
    jsonb_build_object(
      'username', p.username, 'name', p.display_name, 'avatar', p.avatar,
      'messages', coalesce((
        select jsonb_agg(jsonb_build_object('at', m.created_at, 'text', m.message) order by m.created_at desc)
        from (
          select t.created_at, t.message from public.trades t
          where t.from_user = them and t.to_user = me and t.message is not null
          order by t.created_at desc limit 10
        ) m
      ), '[]'::jsonb),
      'requests', case when public.trade_are_friends(me, them) then coalesce((
        select jsonb_agg(jsonb_build_object('at', r.created_at, 'name', r.name, 'series', r.series, 'note', r.note) order by r.created_at desc)
        from public.car_requests r where r.user_id = them
      ), '[]'::jsonb) else '[]'::jsonb end
    )
  from public.profiles p where p.id = them;
  return 'sent';
end;
$$;

do $$
declare fn text;
begin
  foreach fn in array array['live_offers()', 'close_requests_on_unfriend()', 'close_requests_on_trade()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array[
    'ask_for_car(text, text, int, text)', 'remove_request(uuid)', 'offer_car(uuid, uuid)', 'take_back_offer(uuid)',
    'pass_offer(uuid)', 'my_requests()', 'propose_trade(text, uuid[], uuid[], text, uuid)', 'trade_badge()',
    'report_user(text, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

select 'Car requests are ready' as result;
