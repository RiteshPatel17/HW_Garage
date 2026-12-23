-- =====================================================================
-- Hot Wheels Garage - friend's garage page, "For trade" status and sharing settings
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to re-run. Needs 006_friends.sql.
--
-- - Cars can be marked "For trade".
-- - Three sharing switches per user, all OFF until they turn them on.
-- - Friends read a garage only through friend_garage(), which checks the friendship and the switches and
--   never returns what you paid, your notes, or sold cars. The tables themselves stay private.
-- =====================================================================

alter table public.cars drop constraint if exists cars_status_check;
alter table public.cars
  add constraint cars_status_check check (status in ('in_collection', 'for_trade', 'for_sale', 'sold'));

alter table public.profiles add column if not exists share_listed boolean not null default false;
alter table public.profiles add column if not exists share_wishlist boolean not null default false;
alter table public.profiles add column if not exists share_collection boolean not null default false;
grant update (share_listed, share_wishlist, share_collection) on public.profiles to authenticated;

-- A friend's garage (or your own, to preview what friends see). null if you aren't friends.
-- At most 500 cars and 500 wishes; car_total says how many cars are shared altogether.
create or replace function public.friend_garage(name text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with owner as (
    select p.*
    from public.profiles p
    where p.username = lower(trim(leading '@' from trim(friend_garage.name)))
      and (
        p.id = auth.uid()
        or exists (
          select 1 from public.friendships f
          where f.status = 'accepted'
            and least(f.requester, f.addressee) = least(p.id, auth.uid())
            and greatest(f.requester, f.addressee) = greatest(p.id, auth.uid())
        )
      )
  ),
  shared as (
    select c.*
    from public.cars c
    join owner o on o.id = c.user_id
    where c.quantity > 0
      and (
        (c.status in ('for_trade', 'for_sale') and (o.share_listed or o.share_collection))
        or (c.status = 'in_collection' and o.share_collection)
      )
  )
  select jsonb_build_object(
    'self', o.id = auth.uid(),
    'username', o.username,
    'display_name', o.display_name,
    'avatar', o.avatar,
    'avatar_url', case when o.avatar is null then o.avatar_url end,
    'currency', o.currency,
    'share_listed', o.share_listed or o.share_collection,
    'share_wishlist', o.share_wishlist,
    'share_collection', o.share_collection,
    'car_total', (select count(*) from shared),
    'cars', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'series', s.series, 'year', s.year, 'case_letter', s.case_letter,
        'type', s.type, 'condition', s.condition, 'quantity', s.quantity, 'photo_url', s.photo_url,
        'status', s.status, 'asking_price', case when s.status = 'for_sale' then s.asking_price end
      ) order by s.status = 'in_collection', s.created_at desc)
      from (select * from shared order by status = 'in_collection', created_at desc limit 500) s
    ), '[]'::jsonb),
    'wishlist', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id, 'name', w.name, 'series', w.series, 'year', w.year, 'type', w.type, 'priority', w.priority
      ) order by array_position(array['high', 'medium', 'low'], w.priority), w.created_at desc)
      from (
        select * from public.wishlist
        where user_id = o.id and o.share_wishlist and not found
        order by array_position(array['high', 'medium', 'low'], priority), created_at desc
        limit 500
      ) w
    ), '[]'::jsonb)
  )
  from owner o;
$$;

revoke all on function public.friend_garage(text) from public, anon;
grant execute on function public.friend_garage(text) to authenticated;

notify pgrst, 'reload schema';
