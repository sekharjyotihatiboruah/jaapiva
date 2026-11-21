begin;

create or replace function public.request_booking(p_ride uuid, p_pickup integer, p_drop integer, p_seats integer, p_message text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); r public.rides; v_ps integer; v_ds integer; v_id uuid;
begin
  if v_uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then raise exception 'Your account is suspended'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and identity_verified) then
    raise exception using errcode = 'JP001', message = 'Verify your ID before requesting a ride';
  end if;
  select * into r from public.rides where id = p_ride;
  if not found or r.status <> 'open' or r.departs_at <= now() then raise exception 'This ride is not available'; end if;
  if r.driver_id = v_uid then raise exception 'You cannot book your own ride'; end if;
  if r.seats_available < p_seats then raise exception 'Not enough seats left'; end if;
  select seq into v_ps from public.ride_stops where ride_id = p_ride and place_id = p_pickup;
  select seq into v_ds from public.ride_stops where ride_id = p_ride and place_id = p_drop;
  if v_ps is null or v_ds is null or v_ps >= v_ds then raise exception 'Pickup and drop-off do not fit this ride''s route'; end if;
  if exists (select 1 from public.bookings where ride_id = p_ride and passenger_id = v_uid and status in ('pending','accepted')) then
    raise exception 'You already have a request on this ride'; end if;
  if (select count(*) from public.bookings where passenger_id = v_uid and status = 'pending') >= 5 then
    raise exception 'Too many pending requests. Wait for replies first'; end if;
  insert into public.bookings (ride_id, passenger_id, pickup_place_id, drop_place_id, seats_requested, message)
  values (p_ride, v_uid, p_pickup, p_drop, p_seats, nullif(trim(p_message), ''))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.get_contact(p_booking uuid)
returns table (contact_name text, contact_phone text)
language plpgsql security definer set search_path = public as $$
begin
  return query
    select p.display_name, u.phone
    from public.bookings b
    join public.rides r on r.id = b.ride_id
    join public.profiles p on p.id = case when auth.uid() = r.driver_id then b.passenger_id else r.driver_id end
    join public.user_private u on u.user_id = p.id
    where b.id = p_booking
      and auth.uid() in (b.passenger_id, r.driver_id)
      and b.status = 'accepted'
      and r.status in ('open', 'full', 'started');
  if not found then raise exception 'Contact is unavailable for this ride'; end if;
end $$;

commit;
