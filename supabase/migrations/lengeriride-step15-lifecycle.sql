-- Jaapiva Step 15: ride lifecycle (start / finish), notifications, ongoing-ride lookup.
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.
-- Safe for existing data: nothing is deleted. It only adds columns, a table, functions and triggers,
-- and widens the allowed ride statuses.

------------------------------------------------------------
-- 1. RIDE STATUSES: add "started" and "completed"
------------------------------------------------------------
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.rides'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%status%'
  loop
    execute format('alter table public.rides drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.rides add constraint rides_status_check
  check (status in ('open','full','started','completed','cancelled'));
alter table public.rides add column started_at   timestamptz;
alter table public.rides add column completed_at timestamptz;

------------------------------------------------------------
-- 2. NOTIFICATIONS (one row per person per event; duplicates are impossible)
------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null check (type in ('request_received','request_accepted','request_rejected',
                                           'ride_started','ride_completed','ride_cancelled')),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  ride_id    uuid references public.rides(id) on delete set null,
  actor_id   uuid references public.profiles(id) on delete set null,
  data       jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_once on public.notifications (user_id, type, booking_id);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
create policy notifications_read on public.notifications for select to authenticated using (user_id = auth.uid());
revoke all on public.notifications from anon;
revoke insert, update, delete, truncate on public.notifications from authenticated;

-- Live updates in the app (Supabase Realtime). Harmless if already added.
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
         when undefined_object then null;
end $$;

------------------------------------------------------------
-- 3. CREATING NOTIFICATIONS (automatic, from triggers)
------------------------------------------------------------
create function public._notify(p_user uuid, p_type text, p_booking uuid, p_actor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; v_ride uuid;
begin
  select b.ride_id,
         jsonb_build_object('from', o.name, 'to', t.name, 'pickup', pk.name, 'drop', dp.name,
                            'departs_at', r.departs_at, 'seats', b.seats_requested,
                            'actor_name', a.display_name, 'actor_avatar', a.avatar_url)
    into v_ride, d
  from public.bookings b
  join public.rides  r  on r.id  = b.ride_id
  join public.places o  on o.id  = r.origin_place_id
  join public.places t  on t.id  = r.destination_place_id
  join public.places pk on pk.id = b.pickup_place_id
  join public.places dp on dp.id = b.drop_place_id
  left join public.profiles a on a.id = p_actor
  where b.id = p_booking;
  if d is null then return; end if;
  insert into public.notifications (user_id, type, booking_id, ride_id, actor_id, data)
  values (p_user, p_type, p_booking, v_ride, p_actor, d)
  on conflict (user_id, type, booking_id) do nothing;
end $$;

create function public.trg_booking_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_driver uuid;
begin
  select driver_id into v_driver from public.rides where id = new.ride_id;
  if tg_op = 'INSERT' then
    if new.status = 'pending' then perform public._notify(v_driver, 'request_received', new.id, new.passenger_id); end if;
  elsif new.status is distinct from old.status then
    if new.status = 'accepted' then perform public._notify(new.passenger_id, 'request_accepted', new.id, v_driver);
    elsif new.status = 'rejected' then perform public._notify(new.passenger_id, 'request_rejected', new.id, v_driver);
    end if;
  end if;
  return null;
end $$;
create trigger bookings_notify after insert or update of status on public.bookings
  for each row execute function public.trg_booking_notify();

create function public.trg_ride_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare b record; t text;
begin
  if new.status is distinct from old.status and new.status in ('started','completed','cancelled') then
    t := case new.status when 'started' then 'ride_started' when 'completed' then 'ride_completed' else 'ride_cancelled' end;
    for b in select id, passenger_id, status from public.bookings where ride_id = new.id loop
      if (new.status in ('started','completed') and b.status = 'accepted')
         or (new.status = 'cancelled' and b.status in ('pending','accepted')) then
        perform public._notify(b.passenger_id, t, b.id, new.driver_id);
      end if;
    end loop;
  end if;
  return null;
end $$;
create trigger rides_notify after update of status on public.rides
  for each row execute function public.trg_ride_notify();

-- Requests that are already waiting get a notification too, so hosts do not miss them.
select public._notify(r.driver_id, 'request_received', b.id, b.passenger_id)
from public.bookings b join public.rides r on r.id = b.ride_id
where b.status = 'pending' and r.status in ('open','full');

------------------------------------------------------------
-- 4. START AND FINISH A RIDE (host only)
------------------------------------------------------------
create function public.start_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.rides; v_uid uuid := auth.uid();
begin
  select * into r from public.rides where id = p_ride for update;
  if not found or r.driver_id is distinct from v_uid then raise exception 'Ride not found'; end if;
  if r.status = 'started' then return; end if;
  if r.status not in ('open','full') then raise exception 'This ride cannot be started'; end if;
  if r.departs_at > now() + interval '3 hours' then raise exception 'You can start a ride up to 3 hours before it leaves'; end if;
  if not exists (select 1 from public.bookings where ride_id = p_ride and status = 'accepted') then
    raise exception 'Accept at least one Dost before starting the ride'; end if;
  if exists (select 1 from public.rides where driver_id = v_uid and status = 'started' and id <> p_ride) then
    raise exception 'Finish your other ongoing ride first'; end if;
  update public.rides set status = 'started', started_at = now() where id = p_ride;
  update public.bookings set status = 'rejected', decided_at = now() where ride_id = p_ride and status = 'pending';
end $$;

create function public.finish_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  select * into r from public.rides where id = p_ride for update;
  if not found or r.driver_id is distinct from auth.uid() then raise exception 'Ride not found'; end if;
  if r.status = 'completed' then return; end if;
  if r.status <> 'started' then raise exception 'Only a ride that has started can be finished'; end if;
  update public.rides set status = 'completed', completed_at = now() where id = p_ride;
end $$;

-- A ride that has started can no longer be cancelled (finish it instead), and its riders cannot drop out.
create or replace function public.cancel_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  select * into r from public.rides where id = p_ride for update;
  if not found or r.driver_id <> auth.uid() then raise exception 'Ride not found'; end if;
  if r.status = 'cancelled' then return; end if;
  if r.status in ('started','completed') then raise exception 'A ride that has started cannot be cancelled. Finish it instead'; end if;
  update public.rides set status = 'cancelled' where id = p_ride;
  update public.bookings set status = 'cancelled' where ride_id = p_ride and status in ('pending','accepted');
end $$;

create or replace function public.cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; r public.rides;
begin
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Request not found'; end if;
  select * into r from public.rides where id = b.ride_id for update;
  select * into b from public.bookings where id = p_booking for update;
  if b.passenger_id <> auth.uid() then raise exception 'Only the Dost can cancel'; end if;
  if b.status not in ('pending','accepted') then raise exception 'This request cannot be cancelled'; end if;
  if r.status in ('started','completed') then raise exception 'This ride has already started'; end if;
  if b.status = 'accepted' and r.status <> 'cancelled' then
    update public.rides
       set seats_available = least(seats_total, seats_available + b.seats_requested),
           status = case when status = 'full' then 'open' else status end
     where id = r.id;
  end if;
  update public.bookings set status = 'cancelled' where id = b.id;
end $$;

------------------------------------------------------------
-- 5. READ NOTIFICATIONS, FIND THE ONGOING RIDE
------------------------------------------------------------
create function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
$$;

-- The one ride this person is travelling on right now: started, not finished, and they are the host or an accepted rider.
-- A ride left "started" for more than 24 hours is treated as stale and no longer shown as ongoing.
create function public.my_active_ride()
returns table (ride_id uuid, role text, booking_id uuid, started_at timestamptz, departs_at timestamptz,
               origin_name text, dest_name text, pickup_name text, drop_name text,
               other_id uuid, other_name text, other_avatar text, party integer)
language sql stable security definer set search_path = public as $$
  select * from (
    select r.id as ride_id, 'host'::text as role, null::uuid as booking_id, r.started_at, r.departs_at,
           o.name as origin_name, t.name as dest_name, o.name as pickup_name, t.name as drop_name,
           null::uuid as other_id, null::text as other_name, null::text as other_avatar,
           (select count(*)::int from public.bookings b where b.ride_id = r.id and b.status = 'accepted') as party
    from public.rides r
    join public.places o on o.id = r.origin_place_id
    join public.places t on t.id = r.destination_place_id
    where r.driver_id = auth.uid() and r.status = 'started' and r.started_at > now() - interval '24 hours'
    union all
    select r.id, 'passenger', b.id, r.started_at, r.departs_at, o.name, t.name, pk.name, dp.name,
           r.driver_id, h.display_name, h.avatar_url, b.seats_requested
    from public.bookings b
    join public.rides r on r.id = b.ride_id
    join public.places o  on o.id  = r.origin_place_id
    join public.places t  on t.id  = r.destination_place_id
    join public.places pk on pk.id = b.pickup_place_id
    join public.places dp on dp.id = b.drop_place_id
    join public.profiles h on h.id = r.driver_id
    where b.passenger_id = auth.uid() and b.status = 'accepted' and r.status = 'started'
      and r.started_at > now() - interval '24 hours'
  ) x
  order by x.started_at desc
  limit 1;
$$;

------------------------------------------------------------
-- 6. PERMISSIONS
------------------------------------------------------------
revoke all on function public._notify(uuid,text,uuid,uuid) from public, anon, authenticated;
revoke all on function public.trg_booking_notify() from public, anon, authenticated;
revoke all on function public.trg_ride_notify() from public, anon, authenticated;
revoke all on function public.start_ride(uuid) from public, anon;
revoke all on function public.finish_ride(uuid) from public, anon;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
revoke all on function public.my_active_ride() from public, anon;
grant execute on function public.start_ride(uuid) to authenticated;
grant execute on function public.finish_ride(uuid) to authenticated;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;
grant execute on function public.my_active_ride() to authenticated;
