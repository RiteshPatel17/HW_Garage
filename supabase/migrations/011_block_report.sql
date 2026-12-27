-- =====================================================================
-- Hot Wheels Garage - block and report people
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 010_security.sql.
-- If you ever re-run an older script, run this one again afterwards.
--
-- - Blocking someone ends the friendship, takes back open offers and calls off agreed trades.
--   They can't find you, ask to be friends, see your garage or send offers. They aren't told.
-- - To them you simply don't exist: the answers are the same as for a username nobody has.
-- - Reports can only be read by you, the owner, here in Supabase: see supabase/reports.sql.
-- - Nobody can reach these tables directly: everything goes through the functions below.
-- =====================================================================

create table if not exists public.blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter    uuid references public.profiles (id) on delete set null, -- the report stays if they leave
  reported    uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (reason in ('rude', 'scam', 'spam', 'name', 'underage', 'other')),
  details     text check (char_length(details) <= 500),
  seen        jsonb not null, -- how the reported person looked then: they can change their name later
  status      text not null default 'open' check (status in ('open', 'closed')),
  created_at  timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports (status, created_at);
create index if not exists reports_reporter_idx on public.reports (reporter, created_at);
create index if not exists reports_reported_idx on public.reports (reported);

alter table public.blocks enable row level security;  -- no policies on purpose
alter table public.reports enable row level security;
revoke all on public.blocks, public.reports from anon, authenticated;

-- ---------- helpers (only used by the functions below, not callable by users) ----------

create or replace function public.has_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where blocker = a and blocked = b);
$$;

-- Who you can block or report by username. Someone who blocked you looks like nobody, unless you've had a
-- trade together: blocking you must not get them out of a report.
create or replace function public.person_named(name text)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
  where auth.uid() is not null
    and p.username = lower(trim(leading '@' from trim(person_named.name)))
    and (
      not public.has_blocked(p.id, auth.uid())
      or exists (
        select 1 from public.trades t
        where (t.from_user = p.id and t.to_user = auth.uid()) or (t.from_user = auth.uid() and t.to_user = p.id)
      )
    );
$$;

-- One thing at a time between two people, so a request can't slip in while a block is being saved
create or replace function public.lock_pair(a uuid, b uuid)
returns void language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(least(a, b)::text || greatest(a, b)::text, 0));
$$;

-- ---------- what the app calls ----------

-- 'blocked' | 'self' | 'not_found' | 'limit'
create or replace function public.block_user(name text)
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
  if (select count(*) from public.blocks where blocker = me) >= 1000 then
    return 'limit';
  end if;

  perform public.lock_pair(me, them);
  insert into public.blocks (blocker, blocked) values (me, them) on conflict do nothing;

  -- Agreed trades first: they get to know those are off, so nobody waits at a meetup
  update public.trades set status = 'cancelled', unseen_by = them, updated_at = now()
  where status = 'accepted' and ((from_user = me and to_user = them) or (from_user = them and to_user = me));
  update public.trades set status = 'cancelled', unseen_by = null, updated_at = now()
  where status = 'pending' and ((from_user = me and to_user = them) or (from_user = them and to_user = me));

  delete from public.friendships
  where (requester = me and addressee = them) or (requester = them and addressee = me);
  return 'blocked';
end;
$$;

-- Unblocking doesn't bring the friendship back
create or replace function public.unblock_user(who uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = auth.uid() and blocked = who;
$$;

create or replace function public.my_blocks()
returns table (user_id uuid, username text, avatar text, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.avatar, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc;
$$;

-- 'sent' | 'already' (your last report about them is still open) | 'self' | 'not_found' | 'limit' | 'invalid'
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
      ), '[]'::jsonb)
    )
  from public.profiles p where p.id = them;
  return 'sent';
end;
$$;

-- ---------- existing functions, now respecting blocks ----------

-- As in 010, plus: someone who blocked you isn't found, and people you blocked say so
create or replace function public.find_user(name text)
returns table (id uuid, username text, avatar text, avatar_url text, relation text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.avatar,
    case when p.avatar is null and (p.id = auth.uid() or f.status = 'accepted') then p.avatar_url end,
    case
      when p.id = auth.uid() then 'self'
      when public.has_blocked(auth.uid(), p.id) then 'blocked'
      when f.status = 'accepted' then 'friend'
      when f.requester = auth.uid() then 'sent'
      when f.addressee = auth.uid() then 'incoming'
      else 'none'
    end
  from public.profiles p
  left join public.friendships f
    on least(f.requester, f.addressee) = least(p.id, auth.uid())
   and greatest(f.requester, f.addressee) = greatest(p.id, auth.uid())
  where auth.uid() is not null and p.username = lower(trim(leading '@' from trim(name)))
    and not public.has_blocked(p.id, auth.uid());
$$;

-- As in 006, plus 'blocked' (you blocked them) and 'not_found' when they blocked you
create or replace function public.send_friend_request(name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid;
  existing public.friendships;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    return 'no_username';
  end if;
  select id into them from public.profiles where username = lower(trim(leading '@' from trim(name)));
  if them is null then
    return 'not_found';
  end if;
  if them = me then
    return 'self';
  end if;

  perform public.lock_pair(me, them);
  if public.has_blocked(them, me) then
    return 'not_found';
  end if;
  if public.has_blocked(me, them) then
    return 'blocked';
  end if;

  select * into existing from public.friendships
  where least(requester, addressee) = least(me, them) and greatest(requester, addressee) = greatest(me, them)
  for update;
  if found then
    if existing.status = 'accepted' then
      return 'friends';
    end if;
    if existing.requester = me then
      return 'pending';
    end if;
    update public.friendships set status = 'accepted', responded_at = now() where id = existing.id;
    return 'accepted';
  end if;

  -- Stop request spam: at most 50 waiting at once
  if (select count(*) from public.friendships where requester = me and status = 'pending') >= 50 then
    return 'limit';
  end if;

  insert into public.friendships (requester, addressee) values (me, them);
  return 'sent';
exception when unique_violation then
  return 'pending';
end;
$$;

-- As in 009, without people you blocked, and with Google photos only for people who are still friends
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
      and not public.has_blocked(auth.uid(), case when t.from_user = auth.uid() then t.to_user else t.from_user end)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'mine', m.is_mine, 'status', m.status, 'message', m.message, 'is_counter', m.is_counter,
    'updated_at', m.updated_at,
    'i_done', case when m.is_mine then m.from_done else m.to_done end,
    'they_done', case when m.is_mine then m.to_done else m.from_done end,
    'username', p.username, 'avatar', p.avatar,
    'avatar_url', case when p.avatar is null and public.trade_are_friends(auth.uid(), p.id) then p.avatar_url end,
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
    and (t.unseen_by = auth.uid() or (t.to_user = auth.uid() and t.status = 'pending'))
    and not public.has_blocked(auth.uid(), case when t.from_user = auth.uid() then t.to_user else t.from_user end);
$$;

do $$
declare fn text;
begin
  foreach fn in array array['has_blocked(uuid, uuid)', 'person_named(text)', 'lock_pair(uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array[
    'block_user(text)', 'unblock_user(uuid)', 'my_blocks()', 'report_user(text, text, text)',
    'find_user(text)', 'send_friend_request(text)', 'my_trades()', 'trade_badge()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

select 'Block and report are ready' as result;
