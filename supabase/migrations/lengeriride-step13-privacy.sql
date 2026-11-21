-- Jaapiva Step 13: let users see their own number and delete their own account.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.

------------------------------------------------------------
-- 1. REPORTS SURVIVE ACCOUNT DELETION (without the person's identity)
------------------------------------------------------------
alter table public.reports alter column reporter_id drop not null;
alter table public.reports alter column reported_user_id drop not null;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.reports'::regclass and contype = 'f'
      and conkey && (select array_agg(attnum) from pg_attribute
                     where attrelid = 'public.reports'::regclass and attname in ('reporter_id','reported_user_id'))
  loop
    execute format('alter table public.reports drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.reports add foreign key (reporter_id)      references public.profiles(id) on delete set null;
alter table public.reports add foreign key (reported_user_id) references public.profiles(id) on delete set null;

-- Admin list now copes with deleted people.
create or replace function public.admin_list_reports(p_status text default 'open')
returns table (r_id uuid, r_created timestamptz, r_status text, r_reason text, r_details text,
               reporter uuid, reporter_name text, reported uuid, reported_name text, reported_suspended boolean)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select r.id, r.created_at, r.status, r.reason, r.details,
           r.reporter_id, coalesce(rp.display_name, 'Deleted user'),
           r.reported_user_id, coalesce(tp.display_name, 'Deleted user'), coalesce(tp.is_suspended, false)
    from public.reports r
    left join public.profiles rp on rp.id = r.reporter_id
    left join public.profiles tp on tp.id = r.reported_user_id
    where p_status = 'all'
       or (p_status = 'open' and r.status in ('open','reviewing'))
       or r.status = p_status
    order by r.created_at desc
    limit 100;
end $$;

------------------------------------------------------------
-- 2. SEE MY OWN NUMBER
------------------------------------------------------------
create function public.get_my_phone() returns text
language sql stable security definer set search_path = public as $$
  select phone from public.user_private where user_id = auth.uid();
$$;

------------------------------------------------------------
-- 3. DELETE MY ACCOUNT
------------------------------------------------------------
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.admins where user_id = v_uid) then
    raise exception 'Admin accounts cannot be deleted here';
  end if;
  perform public.admin_suspend_user(v_uid);   -- cancels their rides and requests, returns seats
  delete from public.bookings where passenger_id = v_uid
     or ride_id in (select id from public.rides where driver_id = v_uid);
  delete from public.rides where driver_id = v_uid;
  delete from auth.users where id = v_uid;    -- profile and private phone go with it
end $$;

revoke all on function public.get_my_phone() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.get_my_phone() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
