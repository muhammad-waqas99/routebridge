drop policy if exists "Verified students can view partner route stops" on public.stops;
create policy "Verified students can view partner route stops"
on public.stops
for select
to authenticated
using (
  exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    join public.college_partnerships
      on college_partnerships.source_college_id = students.college_id
     and college_partnerships.partner_college_id = routes.college_id
     and college_partnerships.status = 'active'
    where routes.id = stops.route_id
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

insert into public.seat_capacity (trip_id, total_seats, available_seats)
select trips.id, vehicles.seat_capacity, vehicles.seat_capacity
from public.trips
join public.vehicles on vehicles.id = trips.vehicle_id
where not exists (
  select 1 from public.seat_capacity where seat_capacity.trip_id = trips.id
);

do $$
declare
  trip_row record;
begin
  for trip_row in select id from public.trips loop
    perform public.rebuild_trip_seat_capacity(trip_row.id);
  end loop;
end;
$$;

create or replace function public.get_driver_trips()
returns table (
  trip_id uuid,
  route_name text,
  origin_name text,
  destination_name text,
  vehicle_name text,
  registration_number text,
  service_date date,
  departure_time time,
  trip_status public.trip_status,
  started_at timestamptz,
  completed_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can view assigned trips';
  end if;

  return query
  select
    t.id,
    r.name,
    r.origin_name,
    r.destination_name,
    v.name,
    v.registration_number,
    t.service_date,
    t.departure_time,
    t.status,
    t.started_at,
    t.completed_at
  from public.trips t
  join public.routes r on r.id = t.route_id
  join public.vehicles v on v.id = t.vehicle_id
  where t.driver_user_id = auth.uid()
    and t.status <> 'cancelled'
  order by t.service_date desc, t.departure_time;
end;
$$;

revoke all on function public.get_driver_trips() from public;
grant execute on function public.get_driver_trips() to authenticated;
