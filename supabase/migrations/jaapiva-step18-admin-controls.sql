begin;

create table public.admin_operations (
  id boolean primary key default true check (id),
  posting_paused boolean not null default false,
  requests_paused boolean not null default false
);
insert into public.admin_operations default values;
alter table public.admin_operations enable row level security;
revoke all on public.admin_operations from public, anon, authenticated;

create function public.admin_list_users(p_search text, p_offset integer)
returns table (id uuid, display_name text, created_at timestamptz, phone_verified boolean,
  identity_verified boolean, suspended boolean, administrator boolean, has_profile boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select u.id, coalesce(p.display_name, 'No profile yet'), u.created_at,
      u.phone_confirmed_at is not null, coalesce(p.identity_verified, false),
      coalesce(p.is_suspended, false), a.user_id is not null, p.id is not null
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.admins a on a.user_id = u.id
    where coalesce(trim(p_search), '') = ''
       or position(lower(trim(p_search)) in lower(coalesce(p.display_name, ''))) > 0
       or u.id::text = trim(p_search)
    order by u.created_at desc, u.id
    limit 26 offset greatest(coalesce(p_offset, 0), 0);
end $$;

create function public.admin_user_details(p_user uuid)
returns table (bio text, email text, phone text, last_sign_in_at timestamptz,
  identity_status text, vehicles bigint, rides bigint, requests bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select p.bio, u.email::text, u.phone::text, u.last_sign_in_at,
      coalesce(i.status, 'not_submitted'),
      (select count(*) from public.vehicles v where v.owner_id = u.id),
      (select count(*) from public.rides r where r.driver_id = u.id),
      (select count(*) from public.bookings b where b.passenger_id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.identity_verifications i on i.user_id = u.id
    where u.id = p_user;
end $$;

create function public.admin_list_rides(p_status text, p_offset integer)
returns table (id uuid, host text, origin text, destination text, departs_at timestamptz,
  status text, seats_total integer, seats_available integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query
    select r.id, p.display_name, o.name, d.name, r.departs_at, r.status, r.seats_total, r.seats_available
    from public.rides r
    join public.profiles p on p.id = r.driver_id
    join public.places o on o.id = r.origin_place_id
    join public.places d on d.id = r.destination_place_id
    where p_status = 'all' or r.status = p_status
    order by r.departs_at desc, r.id
    limit 26 offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- The Host and the admin console share the same cancellation and notification path.
create or replace function public.cancel_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  select * into r from public.rides where id = p_ride for update;
  if not found or (r.driver_id is distinct from auth.uid() and not public.is_admin()) then
    raise exception 'Ride not found';
  end if;
  if r.status = 'cancelled' then return; end if;
  if r.status in ('started','completed') then raise exception 'A ride that has started cannot be cancelled. Finish it instead'; end if;
  update public.rides set status = 'cancelled' where id = p_ride;
  update public.bookings set status = 'cancelled' where ride_id = p_ride and status in ('pending','accepted');
end $$;

create function public.admin_get_operations()
returns table (posting_paused boolean, requests_paused boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select s.posting_paused, s.requests_paused from public.admin_operations s where s.id;
end $$;

create function public.admin_set_operation(p_operation text, p_paused boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  case p_operation
    when 'posting' then update public.admin_operations set posting_paused = p_paused where id;
    when 'requests' then update public.admin_operations set requests_paused = p_paused where id;
    else raise exception 'Unknown operation';
  end case;
end $$;

create function public.check_admin_operation_pause() returns trigger
language plpgsql security definer set search_path = public as $$
declare paused boolean;
begin
  select case tg_table_name when 'rides' then s.posting_paused else s.requests_paused end
    into paused from public.admin_operations s where s.id for share;
  if paused then
    raise exception '%', case tg_table_name when 'rides' then 'New ride posting is temporarily paused.'
      else 'New seat requests are temporarily paused.' end;
  end if;
  return new;
end $$;

create trigger rides_check_admin_pause before insert on public.rides
  for each row execute function public.check_admin_operation_pause();
create trigger bookings_check_admin_pause before insert on public.bookings
  for each row execute function public.check_admin_operation_pause();

revoke all on function public.check_admin_operation_pause() from public, anon, authenticated;
revoke all on function public.admin_list_users(text, integer), public.admin_user_details(uuid),
  public.admin_list_rides(text, integer), public.admin_get_operations(), public.admin_set_operation(text, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_list_users(text, integer), public.admin_user_details(uuid),
  public.admin_list_rides(text, integer), public.admin_get_operations(), public.admin_set_operation(text, boolean)
  to authenticated;

commit;
