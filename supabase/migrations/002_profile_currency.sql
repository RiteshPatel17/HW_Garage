-- =====================================================================
-- Hot Wheels Garage - per-user settings: currency and default purchase prices
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Users can already update only their own profile row (policy "profiles_update_own").
-- =====================================================================
alter table public.profiles
  add column if not exists currency text not null default 'USD';

alter table public.profiles drop constraint if exists profiles_currency_format;
alter table public.profiles
  add constraint profiles_currency_format check (currency ~ '^[A-Z]{3}$');

-- Default purchase price per product line, e.g. {"mainline": 2, "car-culture": 8}. Empty = store prices.
alter table public.profiles
  add column if not exists default_prices jsonb not null default '{}'::jsonb;

alter table public.profiles drop constraint if exists profiles_default_prices_object;
alter table public.profiles
  add constraint profiles_default_prices_object check (jsonb_typeof(default_prices) = 'object');

-- Tell the API about the new column right away
notify pgrst, 'reload schema';
