-- =====================================================================
-- Hot Wheels Garage - community chat and the admin panel
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 013_chat.sql.
-- If you ever re-run an older script, run this one again afterwards.
-- Afterwards, make yourself admin with supabase/make-admin.sql.
--
-- - One room for everyone who's signed in. Text only. People see your username and car avatar, nothing else.
-- - You agree to the rules before your first message. Links, emails, phone numbers and slurs are refused.
-- - Blocking hides you from each other here too.
-- - Three reports from different people hide a message until an admin looks at it. Reports from accounts
--   younger than a day reach the admin but don't count towards the three, so new accounts can't hide things.
-- - Messages show for 90 days, then they're deleted.
-- - Admins see reports, never private chats. Who is admin can only be changed here in Supabase.
-- - Nobody can reach these tables directly: everything goes through the functions below.
-- =====================================================================

create table if not exists public.admins (
  user_id     uuid primary key references public.profiles (id) on delete cascade
);

create table if not exists public.community_members ( -- agreed to the rules
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  agreed_at   timestamptz not null default now()
);

create table if not exists public.community_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 500),
  state       text not null default 'shown' check (state in ('shown', 'hidden', 'kept')), -- kept: an admin said it's fine
  created_at  timestamptz not null default now()
);
create index if not exists community_messages_at_idx on public.community_messages (created_at desc);
create index if not exists community_messages_user_idx on public.community_messages (user_id, created_at);

create table if not exists public.community_reports (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null, -- no reference on purpose: deleting the message doesn't get you out of the report
  author      uuid not null references public.profiles (id) on delete cascade,
  reporter    uuid references public.profiles (id) on delete set null,
  body        text not null, -- as it was when reported
  reason      text not null check (reason in ('rude', 'scam', 'spam', 'name', 'underage', 'other')),
  status      text not null default 'open' check (status in ('open', 'closed')),
  created_at  timestamptz not null default now(),
  unique (message_id, reporter)
);
create index if not exists community_reports_status_idx on public.community_reports (status, created_at);
create index if not exists community_reports_reporter_idx on public.community_reports (reporter, created_at);
create index if not exists community_reports_author_idx on public.community_reports (author);

create table if not exists public.community_mutes ( -- can read, can't post
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  until       timestamptz, -- null: for good
  created_at  timestamptz not null default now()
);

alter table public.admins enable row level security; -- no policies on purpose
alter table public.community_members enable row level security;
alter table public.community_messages enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_mutes enable row level security;
revoke all on public.admins, public.community_members, public.community_messages, public.community_reports, public.community_mutes
  from anon, authenticated;

-- ---------- helpers (only used by the functions below, not callable by users) ----------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.is_muted(who uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_mutes m where m.user_id = who and (m.until is null or m.until > now()));
$$;

-- Why a message can't go in a room full of strangers, or null if it can: 'link' | 'personal' | 'rude'
create or replace function public.community_problem(words text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when w ~ '\S+@\S+\.\S+'
      or w ~ '\d{3}[)\s.-]{1,3}\d{3}[\s.-]\d{4}' or w ~ '\+\d[\d\s().-]{8,}' or w ~ '(^|\D)\d{10,13}(\D|$)' or w ~ '(^|\D)\d{5}[\s-]\d{5}(\D|$)'
      then 'personal'
    when w ~ '(https?:|www\.|t\.me/|wa\.me|youtu\.be|bit\.ly)'
      or w ~ '[a-z0-9-]\.(com|net|org|io|gg|ca|co\.uk|app|xyz|link|shop|store|ru|info|site|online|top)\M'
      then 'link'
    when w ~ '\m(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|cunts?|nigg(a|er)\w*|fag(got)?s?|rape[ds]?|raping|rapists?|porn\w*|nudes?|nazis?|hitler|whores?|sluts?|assholes?|retard(s|ed)?|kys|kill (yourself|urself))\M'
      then 'rude'
  end
  from (select lower(community_problem.words) as w) x;
$$;

-- ---------- what the app calls ----------

-- The newest 50 messages, oldest first, or the 50 before a moment, and what you can do here.
-- Left out: people you blocked or who blocked you, what you reported, and hidden messages that aren't yours.
create or replace function public.community_page(before timestamptz default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with page as (
    select m.id, m.user_id, m.body, m.state, m.created_at, p.username, p.avatar,
      row_number() over (order by m.created_at desc, m.id) as n
    from public.community_messages m
    join public.profiles p on p.id = m.user_id and p.username is not null
    where m.created_at > now() - interval '90 days'
      and (community_page.before is null or m.created_at < community_page.before)
      and (m.state <> 'hidden' or m.user_id = auth.uid())
      -- blocked either way; looked up once, because every open page asks for this every few seconds
      and m.user_id not in (
        select b.blocked from public.blocks b where b.blocker = (select auth.uid())
        union all
        select b.blocker from public.blocks b where b.blocked = (select auth.uid())
      )
      and not exists (select 1 from public.community_reports r where r.message_id = m.id and r.reporter = auth.uid() and m.state <> 'kept')
    order by m.created_at desc, m.id
    limit 51
  )
  select jsonb_build_object(
    'more', (select count(*) > 50 from page),
    'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', page.id, 'mine', page.user_id = auth.uid(), 'at', page.created_at, 'body', page.body,
        'username', page.username, 'avatar', page.avatar, 'hidden', page.state = 'hidden'
      ) order by page.n desc), '[]'::jsonb)
      from page where page.n <= 50
    ),
    'me', jsonb_build_object(
      'agreed', exists (select 1 from public.community_members c where c.user_id = auth.uid()),
      'muted', public.is_muted(auth.uid()),
      'muted_until', (select m.until from public.community_mutes m where m.user_id = auth.uid() and m.until > now()),
      'admin', public.is_admin()
    )
  )
  where auth.uid() is not null;
$$;

create or replace function public.community_agree()
returns void language sql security definer set search_path = '' as $$
  insert into public.community_members (user_id) select p.id from public.profiles p where p.id = auth.uid() and p.username is not null
  on conflict do nothing;
$$;

-- 'sent' | 'rules' (agree first) | 'muted' | 'invalid' | 'link' | 'personal' | 'rude' | 'repeat' | 'limit'
create or replace function public.community_post(body text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  words text;
  problem text;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not exists (select 1 from public.community_members c where c.user_id = me) then
    return 'rules';
  end if;
  if char_length(community_post.body) > 2000 then
    return 'invalid';
  end if;
  -- Tidied like private chat. Invisible characters go too: they'd get words past the checks.
  words := regexp_replace(replace(community_post.body, E'\r', ''), '[\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]', '', 'g');
  words := regexp_replace(words, '^\s+|\s+$', '', 'g');
  words := nullif(regexp_replace(words, '\n\s*\n', E'\n\n', 'g'), '');
  if words is null or char_length(words) > 500 then
    return 'invalid';
  end if;
  problem := public.community_problem(words);
  if problem is not null then
    return problem;
  end if;

  -- One message at a time per person, so a mute or the limits can't be raced
  perform pg_advisory_xact_lock(hashtextextended('community' || me::text, 0));
  if public.is_muted(me) then
    return 'muted';
  end if;
  if exists (
    select 1 from public.community_messages m
    where m.user_id = me and m.created_at > now() - interval '10 minutes' and lower(m.body) = lower(words)
  ) then
    return 'repeat';
  end if;
  if (select count(*) from public.community_messages m where m.user_id = me and m.created_at > now() - interval '1 minute') >= 5
     or (select count(*) from public.community_messages m where m.user_id = me and m.created_at > now() - interval '1 day') >= 100 then
    return 'limit';
  end if;

  insert into public.community_messages (user_id, body, created_at) values (me, words, clock_timestamp());
  -- Tidy up: messages and answered reports older than 90 days
  delete from public.community_messages m where m.created_at < now() - interval '90 days';
  delete from public.community_reports r where r.status = 'closed' and r.created_at < now() - interval '90 days';
  return 'sent';
end;
$$;

create or replace function public.community_delete(message uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.community_messages where id = message and user_id = auth.uid();
$$;

-- 'sent' | 'gone' | 'self' | 'already' | 'reviewed' (an admin already said it's fine) | 'invalid' | 'limit'
create or replace function public.community_report(message uuid, reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  m public.community_messages;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if reason is null or reason not in ('rude', 'scam', 'spam', 'name', 'underage', 'other') then
    return 'invalid';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('report' || me::text, 0));
  select * into m from public.community_messages c
  where c.id = message and c.created_at > now() - interval '90 days' for update;
  if not found or public.has_blocked(m.user_id, me) then
    return 'gone';
  end if;
  if m.user_id = me then
    return 'self';
  end if;
  if exists (select 1 from public.community_reports r where r.message_id = m.id and r.reporter = me) then
    return 'already';
  end if;
  if m.state = 'hidden' then
    return 'gone';
  end if;
  if m.state = 'kept' then
    return 'reviewed';
  end if;
  if (select count(*) from public.community_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 20 then
    return 'limit';
  end if;

  insert into public.community_reports (message_id, author, reporter, body, reason) values (m.id, m.user_id, me, m.body, community_report.reason);
  if (
    select count(*) from public.community_reports r join public.profiles p on p.id = r.reporter
    where r.message_id = m.id and p.created_at < now() - interval '1 day'
  ) >= 3 then
    update public.community_messages set state = 'hidden' where id = m.id;
  end if;
  return 'sent';
end;
$$;

-- What you posted, for Download my data
create or replace function public.my_community()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', m.created_at, 'text', m.body) order by m.created_at), '[]'::jsonb)
  from public.community_messages m where m.user_id = auth.uid();
$$;

-- As in 013, plus what you posted in the community
create or replace function public.delete_my_messages()
returns void language sql security definer set search_path = '' as $$
  delete from public.chat_messages where from_user = auth.uid();
  delete from public.community_messages where user_id = auth.uid();
$$;

-- ---------- admin panel: every function checks that you're an admin ----------

-- How many things wait for an admin. null when you aren't one
create or replace function public.admin_waiting()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select ((select count(distinct r.message_id) from public.community_reports r where r.status = 'open')
        + (select count(*) from public.reports r where r.status = 'open'))::integer
  where public.is_admin();
$$;

-- {messages: reported community messages, people: reports about people, muted: who can't post}
create or replace function public.admin_overview()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'messages', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.state = 'hidden' desc, x.reports desc, x.at desc), '[]'::jsonb)
      from (
        select r.message_id as id, r.author as user_id, p.username, max(r.body) as body, max(r.created_at) as at,
          count(*) as reports, jsonb_agg(distinct r.reason) as reasons,
          coalesce((select m.state from public.community_messages m where m.id = r.message_id), 'gone') as state,
          public.is_muted(r.author) as muted
        from public.community_reports r join public.profiles p on p.id = r.author
        where r.status = 'open'
        group by r.message_id, r.author, p.username
        order by count(*) desc, max(r.created_at) desc
        limit 100
      ) x
    ),
    'people', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb)
      from (
        select r.id, r.reported as user_id, p.username, r.created_at as at, r.reason, r.details, r.seen,
          (select count(distinct o.reporter) from public.reports o where o.reported = r.reported and o.status = 'open') as reporters,
          public.is_muted(r.reported) as muted
        from public.reports r join public.profiles p on p.id = r.reported
        where r.status = 'open'
        order by r.created_at desc
        limit 100
      ) x
    ),
    'muted', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'username', p.username, 'until', m.until) order by m.created_at desc), '[]'::jsonb)
      from public.community_mutes m join public.profiles p on p.id = m.user_id
      where public.is_muted(m.user_id)
    )
  )
  where public.is_admin();
$$;

-- keep: it's fine, show it, and it can't be reported again. Otherwise it's deleted. Either way its reports are closed.
create or replace function public.admin_message(message uuid, keep boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if keep is null or not public.is_admin() then
    return false;
  end if;
  if keep then
    update public.community_messages set state = 'kept' where id = message;
  else
    delete from public.community_messages where id = message;
  end if;
  update public.community_reports set status = 'closed' where message_id = message;
  return true;
end;
$$;

-- Stop someone posting in the community: days, 0 for good, null to let them post again
create or replace function public.admin_mute(who uuid, days integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() or days not between 0 and 365 or not exists (select 1 from public.profiles p where p.id = who) then
    return false;
  end if;
  if days is null then
    delete from public.community_mutes where user_id = who;
    return true;
  end if;
  insert into public.community_mutes as m (user_id, until)
  values (who, case when days > 0 then now() + make_interval(days => admin_mute.days) end)
  on conflict (user_id) do update set until = excluded.until, created_at = now();
  return true;
end;
$$;

-- You've dealt with a report about a person
create or replace function public.admin_close_report(report uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    return false;
  end if;
  update public.reports set status = 'closed' where id = report;
  return true;
end;
$$;

do $$
declare fn text;
begin
  foreach fn in array array['is_admin()', 'is_muted(uuid)', 'community_problem(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array[
    'community_page(timestamptz)', 'community_agree()', 'community_post(text)', 'community_delete(uuid)',
    'community_report(uuid, text)', 'my_community()', 'delete_my_messages()',
    'admin_waiting()', 'admin_overview()', 'admin_message(uuid, boolean)', 'admin_mute(uuid, integer)', 'admin_close_report(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

select 'Community chat is ready' as result;
