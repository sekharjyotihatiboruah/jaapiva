-- Jaapiva Step 12: admin page support (review reports, suspend, restore) and account deletion.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. WHO IS AN ADMIN
------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references public.profiles(id) on delete cascade
);
alter table public.admins enable row level security;     -- no policies: the app cannot read or change this table
revoke all on public.admins from anon, authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

------------------------------------------------------------
-- 2. ADMIN FUNCTIONS (each one refuses anyone who is not an admin)
------------------------------------------------------------
create function public.admin_list_reports(p_status text default 'open')
returns table (r_id uuid, r_created timestamptz, r_status text, r_reason text, r_details text,
               reporter uuid, reporter_name text, reported uuid, reported_name text, reported_suspended boolean)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select r.id, r.created_at, r.status, r.reason, r.details,
           r.reporter_id, rp.display_name, r.reported_user_id, tp.display_name, tp.is_suspended
    from public.reports r
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles tp on tp.id = r.reported_user_id
    where p_status = 'all'
       or (p_status = 'open' and r.status in ('open','reviewing'))
       or r.status = p_status
    order by r.created_at desc
    limit 100;
end $$;

create function public.admin_set_report_status(p_report uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('open','reviewing','resolved','dismissed') then raise exception 'Unknown status'; end if;
  update public.reports set status = p_status where id = p_report;
end $$;

create function public.admin_suspend(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if exists (select 1 from public.admins where user_id = p_user) then raise exception 'Admins cannot be suspended here'; end if;
  perform public.admin_suspend_user(p_user);
end $$;

create function public.admin_restore(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  perform public.admin_restore_user(p_user);
end $$;

create function public.admin_contact(p_user uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select phone into v from public.user_private where user_id = p_user;
  return v;
end $$;

------------------------------------------------------------
-- 3. DELETE AN ACCOUNT AND ITS DATA (for privacy requests). SQL Editor only.
--    Usage: select public.admin_delete_user('USER-ID');
------------------------------------------------------------
create function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_suspend_user(p_user);   -- cancels their rides/requests and returns seats first
  delete from public.reports  where reporter_id = p_user or reported_user_id = p_user;
  delete from public.bookings where passenger_id = p_user
     or ride_id in (select id from public.rides where driver_id = p_user);
  delete from public.rides where driver_id = p_user;
  delete from auth.users where id = p_user;    -- profile and private phone go with it
end $$;

------------------------------------------------------------
-- 4. PERMISSIONS
------------------------------------------------------------
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_list_reports(text) from public, anon;
revoke all on function public.admin_set_report_status(uuid,text) from public, anon;
revoke all on function public.admin_suspend(uuid) from public, anon;
revoke all on function public.admin_restore(uuid) from public, anon;
revoke all on function public.admin_contact(uuid) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_reports(text) to authenticated;
grant execute on function public.admin_set_report_status(uuid,text) to authenticated;
grant execute on function public.admin_suspend(uuid) to authenticated;
grant execute on function public.admin_restore(uuid) to authenticated;
grant execute on function public.admin_contact(uuid) to authenticated;

------------------------------------------------------------
-- 5. MAKE YOURSELF AN ADMIN (run these two separately, after you have logged in to the app once)
--
--   Step A: find your id. Look for the name you set in the app:
--     select id, display_name, created_at from public.profiles order by created_at;
--
--   Step B: paste your id and run:
--     insert into public.admins (user_id) values ('PASTE-YOUR-ID-HERE');
------------------------------------------------------------
