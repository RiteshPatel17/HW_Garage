-- =====================================================================
-- Hot Wheels Garage - remember which case (A, B, C…) a car shipped in, so the collection can filter by it
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- =====================================================================
alter table public.cars
  add column if not exists case_letter text;

alter table public.cars drop constraint if exists cars_case_letter_format;
alter table public.cars
  add constraint cars_case_letter_format check (case_letter is null or case_letter ~ '^[A-Z]$');

-- Tell the API about the new column right away
notify pgrst, 'reload schema';
