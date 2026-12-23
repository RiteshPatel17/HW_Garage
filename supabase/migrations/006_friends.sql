-- =====================================================================
-- Hot Wheels Garage - friends
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 005_usernames.sql.
--
-- - Find someone by their exact @username (no browsing or searching other users).
-- - Send a request; they accept or decline. Declining, cancelling and unfriending delete the row,
--   so the other person isn't told and either can ask again later.
-- - If they already asked you, adding them back accepts straight away.
-- - Other users only ever see your username and avatar; friends also see your name.
--   Collections, prices and settings stay private.
-- =====================================================================

create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester    uuid not null references public.profiles (id) on delete cascade,
  addressee    uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (requester <> addressee)
);

-- One row per pair of people, whichever way round
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee, status);

alter table public.friendships enable row level security;

-- You can see and remove rows you're part of. Adding and accepting go through the functions below.
drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own" on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

drop policy if exists "friendships_delete_own" on public.friendships;
create policy "friendships_delete_own" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

revoke insert, update on public.friendships from authenticated, anon;

-- Someone by their exact username: only what anyone may see, plus how you're connected
create or replace function public.find_user(name text)
returns table (id uuid, username text, avatar text, avatar_url text, relation text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.avatar, case when p.avatar is null then p.avatar_url end,
    case
      when p.id = auth.uid() then 'self'
      when f.status = 'accepted' then 'friend'
      when f.requester = auth.uid() then 'sent'
      when f.addressee = auth.uid() then 'incoming'
      else 'none'
    end
  from public.profiles p
  left join public.friendships f
    on least(f.requester, f.addressee) = least(p.id, auth.uid())
   and greatest(f.requester, f.addressee) = greatest(p.id, auth.uid())
  where auth.uid() is not null and p.username = lower(trim(leading '@' from trim(name)));
$$;

-- Your friends, requests to you, and requests you sent. Names only for friends.
create or replace function public.my_friends()
returns table (
  friendship_id uuid, relation text, since timestamptz,
  user_id uuid, username text, display_name text, avatar text, avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id,
    case when f.status = 'accepted' then 'friend' when f.requester = auth.uid() then 'sent' else 'incoming' end,
    coalesce(f.responded_at, f.created_at),
    p.id, p.username,
    case when f.status = 'accepted' then p.display_name end,
    p.avatar, case when p.avatar is null then p.avatar_url end
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee) and p.username is not null
  order by coalesce(f.responded_at, f.created_at) desc;
$$;

-- Ask someone to be friends. Returns what happened:
-- 'sent' | 'accepted' (they'd already asked you) | 'friends' | 'pending' | 'self' | 'not_found' | 'no_username' | 'limit'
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

-- Accept a request someone sent you
create or replace function public.accept_friend_request(request uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with done as (
    update public.friendships set status = 'accepted', responded_at = now()
    where id = request and addressee = auth.uid() and status = 'pending'
    returning 1
  )
  select exists (select 1 from done);
$$;

-- How many requests are waiting for you (the badge in the menu)
create or replace function public.friend_request_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.friendships where addressee = auth.uid() and status = 'pending';
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'find_user(text)', 'my_friends()', 'send_friend_request(text)', 'accept_friend_request(uuid)', 'friend_request_count()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
