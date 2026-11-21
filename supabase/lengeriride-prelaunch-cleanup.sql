-- Jaapiva pre-launch cleanup.
-- WARNING: this permanently deletes ALL rides, requests and reports.
-- Run it ONCE, right before you invite real users. Run each numbered part separately.

-- PART 1: remove all test rides, requests and reports.
-- (Stops are removed automatically with their rides. Places and usual roads are kept.)
delete from public.reports;
delete from public.bookings;
delete from public.rides;

-- PART 2: look at your accounts, then decide which are test accounts.
select u.id, u.email, u.phone, u.created_at, p.display_name
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at;

-- PART 3 (optional): delete the test accounts you do not need.
-- Copy the ids you want to remove from the list above into the brackets, then run.
-- Do this only AFTER part 1, because accounts that still have rides or requests cannot be deleted.
--
-- delete from auth.users where id in ('PASTE-ID-1', 'PASTE-ID-2');
--
-- PART 4: quick check that the app's lists are empty. All three numbers should be 0.
select (select count(*) from public.rides)    as rides,
       (select count(*) from public.bookings) as bookings,
       (select count(*) from public.reports)  as reports;
