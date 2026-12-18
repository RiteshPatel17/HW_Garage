-- =====================================================================
-- Hot Wheels Garage - let users delete their own account, and tighten photo storage
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- =====================================================================

-- Delete the signed-in user's account. Their profile, cars and wishlist go with it
-- (those tables reference auth.users with ON DELETE CASCADE). Photos are removed by the
-- app through the Storage API first (Supabase doesn't allow deleting files with SQL).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Users may list their own photo folder (needed to remove their photos when deleting the account)
drop policy if exists "car_photos_select_own" on storage.objects;
create policy "car_photos_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'car-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Make sure the upload limits are on, even if the bucket was created before they were added:
-- 5 MB per photo, JPEG / PNG / WebP only (also checked in the app)
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'car-photos';

notify pgrst, 'reload schema';
