-- Make someone an admin (they get the Admin panel). Not a migration: run it in Supabase (SQL Editor), after 014.
-- 1. Put the username between the quotes, without the @.   2. Run.   The result should list that username.
insert into public.admins (user_id)
select id from public.profiles where username = lower('YOUR_USERNAME')
on conflict do nothing;

select p.username as admins from public.admins a join public.profiles p on p.id = a.user_id;

-- To take it away again:
-- delete from public.admins where user_id = (select id from public.profiles where username = 'THEIR_USERNAME');
