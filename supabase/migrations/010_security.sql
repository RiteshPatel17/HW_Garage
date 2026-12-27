-- =====================================================================
-- Hot Wheels Garage - security: rules the database checks itself
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 009_trades.sql.
--
-- The app already checks what people send. Anyone can also call the database directly with the public key,
-- though, so the same rules live here too:
-- - Photos and links may only point at the Hot Wheels Wiki or this project's own photo storage.
-- - Text has a maximum length, and each account a maximum number of cars, wishes, photos and offers.
-- - Your name and Google photo are only shown to friends you've accepted.
-- - Card scans, lookups and eBay checks have a daily limit, so nobody can run up the bill.
-- Your cars, wishlist, friends and trades are not changed.
--
-- Using your own Supabase project? Replace luqjhyahureztjqsrepx below with your project's id.
-- =====================================================================

-- ---------- Photos and links ----------

create or replace function public.photo_url_ok(url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select url is null or (length(url) <= 1500 and (
    -- the wiki, on its own or two photos for a 2-pack
    url ~ '^https://static\.wikia\.nocookie\.net/[^\s#"<>]+(#(none|none-first|https://static\.wikia\.nocookie\.net/[^\s#"<>]+))?$'
    -- a photo uploaded to this app
    or url ~ '^https://luqjhyahureztjqsrepx\.supabase\.co/storage/v1/object/public/car-photos/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  ));
$$;
-- Checked for every save, so people need to be allowed to run it. It only looks at the text it's given.
revoke all on function public.photo_url_ok(text) from public, anon;
grant execute on function public.photo_url_ok(text) to authenticated;

-- NOT VALID: checks everything saved from now on, without touching the cars already there
alter table public.cars drop constraint if exists cars_safe_links;
alter table public.cars add constraint cars_safe_links check (
  public.photo_url_ok(photo_url)
  and (wiki_url is null or (length(wiki_url) <= 500 and wiki_url ~ '^https://hotwheels\.fandom\.com/[^\s"<>]*$'))
) not valid;

-- ---------- Sizes ----------

alter table public.cars drop constraint if exists cars_text_sizes;
alter table public.cars add constraint cars_text_sizes check (
  length(name) between 1 and 120 and length(series) <= 120 and length(toy_number) <= 20
  and length(colour) <= 60 and length(notes) <= 2000 and quantity <= 9999
) not valid;

alter table public.wishlist drop constraint if exists wishlist_text_sizes;
alter table public.wishlist add constraint wishlist_text_sizes check (
  length(name) between 1 and 120 and length(series) <= 120 and length(notes) <= 2000
) not valid;

alter table public.profiles drop constraint if exists profiles_sizes;
alter table public.profiles add constraint profiles_sizes check (length(default_prices::text) <= 4000) not valid;

-- The most rows one account can have: limit_rows(<most>, <column with the account>)
create or replace function public.limit_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  have bigint;
begin
  execute format('select count(*) from %I.%I where %I = $1', tg_table_schema, tg_table_name, tg_argv[1])
    into have using (to_jsonb(new) ->> tg_argv[1])::uuid;
  if have >= tg_argv[0]::bigint then
    raise exception 'Limit reached: at most % in %', tg_argv[0], tg_table_name using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_rows() from public, anon, authenticated;

drop trigger if exists cars_limit on public.cars;
create trigger cars_limit before insert on public.cars for each row execute function public.limit_rows('5000', 'user_id');
drop trigger if exists wishlist_limit on public.wishlist;
create trigger wishlist_limit before insert on public.wishlist for each row execute function public.limit_rows('2000', 'user_id');
drop trigger if exists car_values_limit on public.car_values;
create trigger car_values_limit before insert on public.car_values for each row execute function public.limit_rows('20000', 'user_id');

-- At most 100 trade offers a day, so nobody can flood a friend by offering and cancelling
create or replace function public.limit_offers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.trades where from_user = new.from_user and created_at > now() - interval '1 day') >= 100 then
    raise exception 'Too many offers today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_offers() from public, anon, authenticated;
drop trigger if exists trades_limit on public.trades;
create trigger trades_limit before insert on public.trades for each row execute function public.limit_offers();

-- ---------- Photo storage: at most 500 photos each, 2 MB per photo (the app shrinks them first) ----------

create or replace function public.photo_space_left()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 500 from storage.objects
  where bucket_id = 'car-photos' and (storage.foldername(name))[1] = auth.uid()::text;
$$;
revoke all on function public.photo_space_left() from public, anon;
grant execute on function public.photo_space_left() to authenticated;

drop policy if exists "car_photos_insert_own" on storage.objects;
create policy "car_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'car-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.photo_space_left())
  );

drop policy if exists "car_photos_update_own" on storage.objects;
create policy "car_photos_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

update storage.buckets
set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'car-photos';

-- ---------- Profiles: only you can read your row; friends see parts of it through the functions ----------

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

-- Names come from Google, so nobody can rename themselves to look like someone else
revoke update on public.profiles from authenticated, anon;
grant update (avatar, currency, default_prices, share_listed, share_wishlist, share_collection) on public.profiles to authenticated;

-- Profile photos only from Google's photo host
create or replace function public.google_photo(url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when length(url) <= 1000 and url ~ '^https://lh[0-9]+\.googleusercontent\.com/[^\s"<>]+$' then url end;
$$;
revoke all on function public.google_photo(text) from public, anon, authenticated;

update public.profiles set avatar_url = null where avatar_url is not null and public.google_photo(avatar_url) is null;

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
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 100),
    public.google_photo(new.raw_user_meta_data ->> 'avatar_url')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Same as in 006_friends.sql, but the Google photo is only returned for yourself and accepted friends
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
    p.avatar, case when p.avatar is null and f.status = 'accepted' then p.avatar_url end
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee) and p.username is not null
  order by coalesce(f.responded_at, f.created_at) desc;
$$;

-- ---------- Daily limits for the things that cost money or lean on other sites ----------

create table if not exists public.usage_counts (
  user_id  uuid not null references auth.users (id) on delete cascade,
  kind     text not null,
  day      date not null default current_date,
  used     int not null default 0,
  primary key (user_id, kind, day)
);
create index if not exists usage_counts_day_idx on public.usage_counts (day, kind);
alter table public.usage_counts enable row level security; -- no policies: only take_quota() reaches it
revoke all on public.usage_counts from anon, authenticated;

-- Count one use. false = today's limit is reached, for this person or for everyone together.
create or replace function public.take_quota(kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  each_max int := case take_quota.kind when 'card_scan' then 30 when 'lookup' then 300 when 'ebay' then 100 end;
  all_max int := case take_quota.kind when 'card_scan' then 300 when 'lookup' then 10000 when 'ebay' then 2000 end;
  mine int;
begin
  if me is null or each_max is null then
    return false;
  end if;
  if (select coalesce(sum(u.used), 0) from public.usage_counts u where u.day = current_date and u.kind = take_quota.kind) >= all_max then
    return false;
  end if;
  insert into public.usage_counts as u (user_id, kind, used) values (me, take_quota.kind, 1)
  on conflict on constraint usage_counts_pkey do update set used = u.used + 1 where u.used < each_max
  returning u.used into mine;
  delete from public.usage_counts u where u.day < current_date - 7;
  return mine is not null;
end;
$$;
revoke all on function public.take_quota(text) from public, anon;
grant execute on function public.take_quota(text) to authenticated;

-- ---------- Nothing at all for people who aren't signed in ----------

revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke all on function public.username_problem(text) from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Cars saved earlier with an unusual photo or link. 0 is what you want to see.
select count(*) as cars_to_check from public.cars
where not public.photo_url_ok(photo_url)
   or (wiki_url is not null and wiki_url !~ '^https://hotwheels\.fandom\.com/')
   or length(name) > 120 or length(series) > 120;
