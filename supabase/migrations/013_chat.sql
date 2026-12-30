-- =====================================================================
-- Hot Wheels Garage - private chat between two friends
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 012_car_requests.sql.
-- If you ever re-run an older script, run this one again afterwards.
--
-- - Only the two friends can read a chat, and only while they're friends. Removing or blocking someone
--   closes it for both; it's there again if you become friends again.
-- - Text, and cars from your own garage. No photos or files.
-- - Messages stay until whoever sent them deletes them (then they're gone for both), or an account is deleted.
-- - Nobody can tell whether you've read their message.
-- - A report includes the last messages that person sent to whoever reports them.
-- - Nobody can reach this table directly: everything goes through the functions below.
-- =====================================================================

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  body        text check (char_length(body) between 1 and 1000),
  car_id      uuid references public.cars (id) on delete set null,
  car_name    text, -- stays if the car is deleted or traded
  unread      boolean not null default true,
  created_at  timestamptz not null default now(),
  check (from_user <> to_user),
  check (body is not null or car_name is not null)
);
create index if not exists chat_messages_pair_idx
  on public.chat_messages (least(from_user, to_user), greatest(from_user, to_user), created_at desc);
create index if not exists chat_messages_from_idx on public.chat_messages (from_user, created_at);
create index if not exists chat_messages_unread_idx on public.chat_messages (to_user, from_user) where unread;
create index if not exists chat_messages_to_idx on public.chat_messages (to_user, created_at);
create index if not exists chat_messages_car_idx on public.chat_messages (car_id) where car_id is not null;

alter table public.chat_messages enable row level security; -- no policies on purpose
revoke all on public.chat_messages from anon, authenticated;

-- ---------- helper (only used by the functions below, not callable by users) ----------

-- The friend with this username, or null: not friends, blocked and nobody all look the same
create or replace function public.friend_named(name text)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p
  where p.username = lower(trim(leading '@' from trim(friend_named.name)))
    and public.trade_are_friends(auth.uid(), p.id);
$$;

-- ---------- what the app calls ----------

-- 'sent' | 'not_friends' | 'invalid' | 'unavailable' (not your car) | 'limit'
create or replace function public.send_message(name text, body text default null, car uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid := public.friend_named(name);
  words text;
  car_called text;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if them is null then
    return 'not_friends';
  end if;

  if char_length(send_message.body) > 4000 then
    return 'invalid';
  end if;
  -- No spaces or empty lines around it, and never more than one empty line in a row
  words := regexp_replace(replace(send_message.body, E'\r', ''), '^\s+|\s+$', '', 'g');
  words := nullif(regexp_replace(words, '\n\s*\n', E'\n\n', 'g'), '');
  if (words is null and car is null) or char_length(words) > 1000 then
    return 'invalid';
  end if;
  if car is not null then
    select c.name into car_called from public.cars c
    where c.id = car and c.user_id = me and c.status <> 'sold' and c.quantity > 0;
    if car_called is null then
      return 'unavailable';
    end if;
  end if;

  -- One message at a time per person, so the limits can't be raced
  perform pg_advisory_xact_lock(hashtextextended('chat' || me::text, 0));
  if (select count(*) from public.chat_messages m where m.from_user = me and m.created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.chat_messages m where m.from_user = me and m.created_at > now() - interval '1 day') >= 500 then
    return 'limit';
  end if;

  perform public.lock_pair(me, them); -- so a message can't slip in while they're blocking you
  if not public.trade_are_friends(me, them) then
    return 'not_friends';
  end if;
  insert into public.chat_messages (from_user, to_user, body, car_id, car_name, created_at)
  values (me, them, words, car, car_called, clock_timestamp());
  return 'sent';
exception when foreign_key_violation then
  return 'unavailable'; -- the car or their account was deleted at that very moment
end;
$$;

-- The newest 50 messages with a friend, oldest first, or the 50 before a moment. null: not your friend.
-- A car's photo and details only show while it's still the sender's: after a trade someone else can edit it.
create or replace function public.chat_with(name text, before timestamptz default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with them as (select public.friend_named(chat_with.name) as id),
  page as (
    select m.*, row_number() over (order by m.created_at desc, m.id) as n
    from public.chat_messages m, them
    where least(m.from_user, m.to_user) = least(auth.uid(), them.id)
      and greatest(m.from_user, m.to_user) = greatest(auth.uid(), them.id)
      and (chat_with.before is null or m.created_at < chat_with.before)
    order by m.created_at desc, m.id
    limit 51
  )
  select jsonb_build_object(
    'more', (select count(*) > 50 from page),
    'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id, 'mine', m.from_user = auth.uid(), 'at', m.created_at, 'body', m.body,
        'car', case when m.car_name is not null then jsonb_build_object('name', m.car_name, 'series', c.series, 'year', c.year,
          'case_letter', c.case_letter, 'type', c.type, 'condition', c.condition, 'photo_url', c.photo_url) end
      ) order by m.n desc), '[]'::jsonb)
      from page m
      left join public.cars c on c.id = m.car_id and c.user_id = m.from_user
      where m.n <= 50
    )
  )
  from them where them.id is not null;
$$;

-- You've seen their messages up to this moment (they aren't told)
create or replace function public.read_chat(name text, upto timestamptz)
returns void language sql security definer set search_path = '' as $$
  update public.chat_messages m set unread = false
  where m.to_user = auth.uid() and m.from_user = public.friend_named(read_chat.name) and m.unread and m.created_at <= upto;
$$;

-- Friends with messages you haven't read: {username: how many}
create or replace function public.chat_unread()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(u.username, u.n), '{}'::jsonb)
  from (
    select p.username, count(*) as n
    from public.chat_messages m join public.profiles p on p.id = m.from_user and p.username is not null
    where m.to_user = auth.uid() and m.unread and public.trade_are_friends(m.from_user, m.to_user)
    group by p.username
  ) u
  where auth.uid() is not null;
$$;

-- Delete a message you sent, for both of you
create or replace function public.delete_message(message uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.chat_messages where id = message and from_user = auth.uid();
$$;

-- Delete everything you ever sent, also to people who aren't your friends any more
create or replace function public.delete_my_messages()
returns void language sql security definer set search_path = '' as $$
  delete from public.chat_messages where from_user = auth.uid();
$$;

-- What you sent, for Download my data. The username only while you're friends.
create or replace function public.my_messages()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'to', case when public.trade_are_friends(m.from_user, m.to_user) then p.username end,
    'at', m.created_at, 'text', m.body, 'car', m.car_name
  ) order by m.created_at), '[]'::jsonb)
  from public.chat_messages m join public.profiles p on p.id = m.to_user
  where m.from_user = auth.uid();
$$;

-- ---------- existing functions, now knowing about chat ----------

-- As in 011, plus: someone who messaged you can still be reported after they block you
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
      or exists (select 1 from public.chat_messages m where m.from_user = p.id and m.to_user = auth.uid())
    );
$$;

-- As in 012, plus the last 50 chat messages they sent you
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
      'chat', coalesce((
        select jsonb_agg(jsonb_build_object('at', m.created_at, 'text', m.body, 'car', m.car_name) order by m.created_at desc)
        from (
          select c.created_at, c.body, c.car_name from public.chat_messages c
          where c.from_user = them and c.to_user = me
          order by c.created_at desc limit 50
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
  foreach fn in array array['friend_named(text)', 'person_named(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array[
    'send_message(text, text, uuid)', 'chat_with(text, timestamptz)', 'read_chat(text, timestamptz)', 'chat_unread()',
    'delete_message(uuid)', 'delete_my_messages()', 'my_messages()', 'report_user(text, text, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

select 'Chat is ready' as result;
