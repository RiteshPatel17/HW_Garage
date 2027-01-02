-- =====================================================================
-- Hot Wheels Garage - wishlist photos, and which friends have a car you're hunting for
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 014_community.sql.
--
-- - Each wish remembers a photo from the Hot Wheels Wiki. Nothing else is accepted as a photo.
-- - Friends only show up with cars they share in their Profile, as on the Trades page.
-- =====================================================================

-- null: not looked up yet. '': looked, and the wiki has none
alter table public.wishlist add column if not exists photo_url text;
alter table public.wishlist drop constraint if exists wishlist_photo;
alter table public.wishlist add constraint wishlist_photo check (
  photo_url = '' or (photo_url like 'https://static.wikia.nocookie.net/%' and length(photo_url) <= 1500)
);

-- [{wish, car, username, avatar, avatar_url}]: friends with a car you're hunting for, one car per friend and wish
create or replace function public.wish_matches()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)
  from (
    select distinct on (w.id, p.username) w.id as wish, c.id as car, p.username, p.avatar,
      case when p.avatar is null then p.avatar_url end as avatar_url
    from public.friendships f
    join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end and p.username is not null
    join public.cars c on c.user_id = p.id
    join public.wishlist w on w.user_id = auth.uid() and not w.found
      and public.trade_car_key(w.name) = public.trade_car_key(c.name)
      and (w.year is null or c.year is null or w.year = c.year)
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee) and public.trade_car_shared(c.id)
    order by w.id, p.username, c.created_at
    limit 500
  ) x;
$$;
revoke all on function public.wish_matches() from public, anon;
grant execute on function public.wish_matches() to authenticated;

notify pgrst, 'reload schema';

select 'Wishlist is ready' as result;
