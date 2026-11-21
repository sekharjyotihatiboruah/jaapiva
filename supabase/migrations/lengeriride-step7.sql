-- Jaapiva Step 7: reports, ride limit, admin suspension.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. REPORTS: only through a function, only about someone you share a booking with
------------------------------------------------------------
drop policy if exists reports_insert on public.reports;
revoke insert, update, delete on public.reports from authenticated;

create function public.create_report(p_reported uuid, p_booking uuid, p_reason text, p_details text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); b public.bookings; r public.rides; v_id uuid;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if p_reported = v_uid then raise exception 'You cannot report yourself'; end if;
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Booking not found'; end if;
  select * into r from public.rides where id = b.ride_id;
  if v_uid not in (b.passenger_id, r.driver_id) or p_reported not in (b.passenger_id, r.driver_id) then
    raise exception 'You can only report someone you have a booking with';
  end if;
  if exists (select 1 from public.reports where reporter_id = v_uid and booking_id = p_booking
             and reported_user_id = p_reported and status in ('open','reviewing')) then
    raise exception 'You have already reported this. We are looking into it';
  end if;
  if (select count(*) from public.reports where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Too many reports today. Please try again tomorrow';
  end if;
  insert into public.reports (reporter_id, reported_user_id, ride_id, booking_id, reason, details)
  values (v_uid, p_reported, r.id, p_booking, p_reason, nullif(trim(p_details), ''))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.create_report(uuid,uuid,text,text) from public, anon;
grant execute on function public.create_report(uuid,uuid,text,text) to authenticated;

------------------------------------------------------------
-- 2. LIMIT: at most 10 upcoming rides per driver
------------------------------------------------------------
create function public.check_ride_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.rides
      where driver_id = new.driver_id and status in ('open','full') and departs_at > now()) >= 10 then
    raise exception 'You already have 10 upcoming rides. Cancel one first';
  end if;
  return new;
end $$;

create trigger rides_limit before insert on public.rides
  for each row execute function public.check_ride_limit();
revoke all on function public.check_ride_limit() from public, anon, authenticated;

------------------------------------------------------------
-- 3. ADMIN: suspend / restore a user. Run these from the SQL Editor only.
------------------------------------------------------------
create function public.admin_suspend_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b record;
begin
  update public.profiles set is_suspended = true where id = p_user;
  -- cancel their rides (and every request on them)
  update public.bookings set status = 'cancelled'
    where status in ('pending','accepted') and ride_id in (select id from public.rides where driver_id = p_user);
  update public.rides set status = 'cancelled' where driver_id = p_user and status in ('open','full');
  -- cancel their seat requests, returning seats on accepted ones
  for b in select bk.id, bk.ride_id, bk.seats_requested, bk.status
           from public.bookings bk join public.rides r on r.id = bk.ride_id
           where bk.passenger_id = p_user and bk.status in ('pending','accepted') and r.status <> 'cancelled' loop
    if b.status = 'accepted' then
      update public.rides set seats_available = least(seats_total, seats_available + b.seats_requested),
             status = case when status = 'full' then 'open' else status end where id = b.ride_id;
    end if;
    update public.bookings set status = 'cancelled' where id = b.id;
  end loop;
end $$;

create function public.admin_restore_user(p_user uuid) returns void
language sql security definer set search_path = public as $$
  update public.profiles set is_suspended = false where id = p_user;
$$;

revoke all on function public.admin_suspend_user(uuid) from public, anon, authenticated;
revoke all on function public.admin_restore_user(uuid) from public, anon, authenticated;

------------------------------------------------------------
-- HOW TO REVIEW REPORTS (run separately, whenever you want):
--
--   select r.created_at, r.status, r.reason, r.details,
--          rep.display_name as reporter, tgt.display_name as reported, r.reported_user_id
--   from public.reports r
--   join public.profiles rep on rep.id = r.reporter_id
--   join public.profiles tgt on tgt.id = r.reported_user_id
--   order by r.created_at desc;
--
-- To suspend:  select public.admin_suspend_user('PASTE-REPORTED-USER-ID');
-- To restore:  select public.admin_restore_user('PASTE-REPORTED-USER-ID');
-- To close a report: update public.reports set status = 'resolved' where id = 'PASTE-REPORT-ID';
------------------------------------------------------------
