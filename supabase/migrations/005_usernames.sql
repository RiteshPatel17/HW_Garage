-- =====================================================================
-- Hot Wheels Garage - usernames (@handles) and car avatars
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
--
-- - Every user picks a unique @username: 3-20 lowercase letters, numbers or _, stored lowercase so
--   "Ritesh" and "ritesh" are the same name. Changeable once every 30 days (fixing your first pick is free).
-- - The rules are checked here in the database, so they hold even if someone skips the app.
-- - Avatars: a car + colour from the app's set ("coupe.orange"), or null for the Google photo.
-- - Display names no longer fall back to the email address, so emails never show to other users.
-- =====================================================================

alter table public.profiles add column if not exists username_changed_at timestamptz;
alter table public.profiles add column if not exists avatar text;

-- Old rows: lowercase, and clear anything that doesn't fit the rules (there shouldn't be any)
update public.profiles set username = lower(username) where username is not null and username <> lower(username);
update public.profiles set username = null where username is not null and username !~ '^[a-z0-9_]{3,20}$';

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_]{3,20}$');

alter table public.profiles drop constraint if exists profiles_avatar_format;
alter table public.profiles
  add constraint profiles_avatar_format check (avatar is null or avatar ~ '^[a-z0-9-]{1,20}\.[a-z0-9-]{1,20}$');

-- Why a username can't be used, or null if it can (format, reserved, rude). Not about who has it.
create or replace function public.username_problem(name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when name is null or name !~ '^[a-z0-9_]{3,20}$' then 'format'
    when name = any (array[
      'admin','administrator','mod','moderator','support','help','staff','team','official','system',
      'root','owner','hwgarage','hw_garage','hotwheels','hot_wheels','mattel','null','undefined',
      'me','you','everyone','profile','settings','dashboard','collection','wishlist','news','trade',
      'trades','chat','chats','community','api','auth','login','signin','signup','privacy','terms'
    ]) then 'reserved'
    when name ~ '(fuck|shit|bitch|cunt|nigg|fagg|rape|porn|nazi|hitler|whore|slut|asshole|retard)' then 'rude'
    else null
  end;
$$;

-- Can the signed-in user take this name? Lets the app check as you type without reading other profiles.
create or replace function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.username_problem(lower(name)) is null
     and not exists (select 1 from public.profiles p where p.username = lower(name) and p.id <> auth.uid());
$$;

-- Set or change the signed-in user's username. Returns null when saved, otherwise why not:
-- 'format' | 'reserved' | 'rude' | 'taken' | 'missing' | 'wait:<ISO date when it can change again>'
create or replace function public.set_username(name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := lower(trim(name));
  current_name text;
  changed_at timestamptz;
  problem text := public.username_problem(lower(trim(name)));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if problem is not null then
    return problem;
  end if;

  select p.username, p.username_changed_at into current_name, changed_at
  from public.profiles p where p.id = auth.uid() for update;
  if not found then
    return 'missing';
  end if;

  if current_name = wanted then
    return null;
  end if;
  if changed_at is not null and changed_at > now() - interval '30 days' then
    return 'wait:' || to_char((changed_at + interval '30 days') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  end if;

  begin
    update public.profiles
    -- the first pick doesn't start the 30 days, so a typo can be fixed straight away
    set username = wanted,
        username_changed_at = case when current_name is null then null else now() end
    where id = auth.uid();
  exception when unique_violation then
    return 'taken';
  end;
  return null;
end;
$$;

revoke all on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
revoke all on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated;

-- Users may only change these columns of their own profile directly. The username goes through
-- set_username() (rules + 30 days), and avatar_url only comes from Google at sign-up.
revoke update on public.profiles from authenticated, anon;
grant update (display_name, avatar, is_public, currency, default_prices) on public.profiles to authenticated;

-- New sign-ups: name from Google, never the email
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Existing users whose display name was filled in with their email: use their Google name, or none
update public.profiles p
set display_name = coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')
from auth.users u
where p.id = u.id and p.display_name = u.email;

notify pgrst, 'reload schema';
