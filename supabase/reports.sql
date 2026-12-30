-- Reports people sent, newest first. Not a migration: run it in Supabase (SQL Editor) whenever you want to check.
-- "people" = how many different people have an open report about them: more than one is worth a closer look.
select
  r.created_at::timestamp(0) as sent,
  p.username                 as reported_now,
  r.seen ->> 'username'      as reported_then,
  r.reason,
  r.details,
  r.seen -> 'messages'       as their_trade_messages,
  r.seen -> 'chat'           as their_chat_messages,
  r.seen -> 'requests'       as their_requests,
  w.username                 as sent_by,
  (select count(distinct o.reporter) from public.reports o where o.reported = r.reported and o.status = 'open') as people,
  r.reported                 as user_id,
  r.id                       as report_id
from public.reports r
join public.profiles p on p.id = r.reported
left join public.profiles w on w.id = r.reporter
where r.status = 'open'
order by r.created_at desc;

-- To stop someone: Authentication -> Users -> search their user_id -> Ban user.
-- When you've dealt with a report, close it (put in its report_id):
-- update public.reports set status = 'closed' where id = 'REPORT-ID';
