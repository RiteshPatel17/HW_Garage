-- =====================================================================
-- Hot Wheels Garage - database schema (Step 2)
-- Run this whole file once in Supabase: SQL Editor -> New query -> Run
-- Safe to re-run: tables use IF NOT EXISTS and policies are dropped first.
-- =====================================================================
 
 
-- ---------------------------------------------------------------------
-- 1. PROFILES  (one row per user, created automatically on sign-up)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text unique,
  display_name  text,
  avatar_url    text,
  is_public     boolean not null default false,
  created_at    timestamptz not null default now()
);
-- Per-user settings: currency and default purchase prices (also in migrations/002_profile_currency.sql for existing databases)
alter table public.profiles add column if not exists currency text not null default 'USD';
alter table public.profiles drop constraint if exists profiles_currency_format;
alter table public.profiles add constraint profiles_currency_format check (currency ~ '^[A-Z]{3}$');
alter table public.profiles add column if not exists default_prices jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_default_prices_object;
alter table public.profiles add constraint profiles_default_prices_object check (jsonb_typeof(default_prices) = 'object');
 
 
-- ---------------------------------------------------------------------
-- 2. CARS  (the collection / inventory)
-- ---------------------------------------------------------------------
create table if not exists public.cars (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
 
  -- details (filled from the wiki search or typed in)
  name            text not null,
  series          text,
  year            int check (year between 1968 and 2100),
  toy_number      text,
  colour          text,
  type            text not null default 'mainline'
                  check (type in ('mainline', 'treasure_hunt', 'super_treasure_hunt', 'premium', 'rlc', 'other')),
  condition       text not null default 'carded'
                  check (condition in ('carded', 'loose', 'damaged_card')),
  quantity        int not null default 1 check (quantity >= 0),
  purchase_price  numeric(10, 2) check (purchase_price >= 0),
  notes           text,
 
  -- image
  photo_url       text,
  image_source    text not null default 'none'
                  check (image_source in ('upload', 'wiki', 'none')),
  wiki_url        text,   -- link back to the wiki page (for credit)
 
  -- selling / marketplace
  status          text not null default 'in_collection'
                  check (status in ('in_collection', 'for_trade', 'for_sale', 'sold')),
  asking_price    numeric(10, 2) check (asking_price >= 0),
  sold_price      numeric(10, 2) check (sold_price >= 0),
  sold_at         timestamptz,
 
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
 
create index if not exists cars_user_id_idx on public.cars (user_id);
create index if not exists cars_user_status_idx on public.cars (user_id, status);
 
 
-- ---------------------------------------------------------------------
-- 3. WISHLIST
-- ---------------------------------------------------------------------
create table if not exists public.wishlist (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  series      text,
  year        int check (year between 1968 and 2100),
  type        text not null default 'mainline'
              check (type in ('mainline', 'treasure_hunt', 'super_treasure_hunt', 'premium', 'rlc', 'other')),
  priority    text not null default 'medium'
              check (priority in ('low', 'medium', 'high')),
  found       boolean not null default false,
  notes       text,
  created_at  timestamptz not null default now()
);
 
create index if not exists wishlist_user_id_idx on public.wishlist (user_id);
 
 
-- ---------------------------------------------------------------------
-- 4. AUTO-UPDATE cars.updated_at ON EVERY EDIT
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
 
drop trigger if exists cars_set_updated_at on public.cars;
create trigger cars_set_updated_at
  before update on public.cars
  for each row execute function public.set_updated_at();
 
 
-- ---------------------------------------------------------------------
-- 5. CREATE A PROFILE AUTOMATICALLY WHEN SOMEONE SIGNS UP WITH GOOGLE
-- ---------------------------------------------------------------------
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
 
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
 
-- Backfill: create profiles for anyone who already signed in before this ran
insert into public.profiles (id, display_name, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
on conflict (id) do nothing;
 
 
-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY  (each user only sees and edits their own data)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.cars     enable row level security;
alter table public.wishlist enable row level security;
 
-- profiles: you can read your own profile, or anyone's profile marked public
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or is_public);
 
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
 
-- cars: full access to your own rows only
drop policy if exists "cars_select_own" on public.cars;
create policy "cars_select_own" on public.cars
  for select to authenticated using (user_id = (select auth.uid()));
 
drop policy if exists "cars_insert_own" on public.cars;
create policy "cars_insert_own" on public.cars
  for insert to authenticated with check (user_id = (select auth.uid()));
 
drop policy if exists "cars_update_own" on public.cars;
create policy "cars_update_own" on public.cars
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
 
drop policy if exists "cars_delete_own" on public.cars;
create policy "cars_delete_own" on public.cars
  for delete to authenticated using (user_id = (select auth.uid()));
 
-- wishlist: full access to your own rows only
drop policy if exists "wishlist_select_own" on public.wishlist;
create policy "wishlist_select_own" on public.wishlist
  for select to authenticated using (user_id = (select auth.uid()));
 
drop policy if exists "wishlist_insert_own" on public.wishlist;
create policy "wishlist_insert_own" on public.wishlist
  for insert to authenticated with check (user_id = (select auth.uid()));
 
drop policy if exists "wishlist_update_own" on public.wishlist;
create policy "wishlist_update_own" on public.wishlist
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
 
drop policy if exists "wishlist_delete_own" on public.wishlist;
create policy "wishlist_delete_own" on public.wishlist
  for delete to authenticated using (user_id = (select auth.uid()));
 
 
-- ---------------------------------------------------------------------
-- 7. STORAGE BUCKET FOR CAR PHOTOS
--    Files are saved as  car-photos/<user_id>/<file>.jpg
--    Public bucket = images load by URL; only the owner can upload/change/delete.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-photos', 'car-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
 
drop policy if exists "car_photos_insert_own" on storage.objects;
create policy "car_photos_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
 
drop policy if exists "car_photos_update_own" on storage.objects;
create policy "car_photos_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
 
drop policy if exists "car_photos_delete_own" on storage.objects;
create policy "car_photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- Account deletion, own-folder listing and upload limits: see migrations/003_account_deletion.sql
-- Case letter on cars: see migrations/004_case_letter.sql
-- Usernames, car avatars and which profile columns users may change: see migrations/005_usernames.sql
-- Friends: see migrations/006_friends.sql. Sharing with friends: see migrations/007_friend_garage.sql
-- What a car is worth over time (car_values): see migrations/008_car_values.sql
-- Trades: see migrations/009_trades.sql. Limits, safe links and tighter profile privacy: see migrations/010_security.sql
