-- =====================================================================
-- Hot Wheels Garage - what a car is worth, tracked over time
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
--
-- One value per car per day, entered by the owner. Private: friends never see it.
-- eBay listings are only shown live and are never saved here.
-- =====================================================================

create table if not exists public.car_values (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  car_id    uuid not null references public.cars (id) on delete cascade,
  value     numeric(10, 2) not null check (value >= 0),
  noted_on  date not null default current_date,
  unique (car_id, noted_on)
);
create index if not exists car_values_user_id_idx on public.car_values (user_id);

alter table public.car_values enable row level security;
revoke all on public.car_values from anon;
grant select, insert, update, delete on public.car_values to authenticated;

-- Your own values, and only for your own cars
drop policy if exists "Own car values" on public.car_values;
create policy "Own car values" on public.car_values
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.cars c where c.id = car_id and c.user_id = (select auth.uid()))
  );

notify pgrst, 'reload schema';
