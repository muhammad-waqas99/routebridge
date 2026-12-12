grant select on table public.routes, public.stops, public.trips, public.seat_capacity, public.operators, public.vehicles to authenticated;

alter table public.routes enable row level security;
alter table public.stops enable row level security;
alter table public.trips enable row level security;
alter table public.seat_capacity enable row level security;
alter table public.operators enable row level security;
alter table public.vehicles enable row level security;

drop policy if exists "Verified students can view active routes" on public.routes;
create policy "Verified students can view active routes"
on public.routes
for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.students
    where students.user_id = auth.uid()
      and students.college_id = routes.college_id
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view route stops" on public.stops;
create policy "Verified students can view route stops"
on public.stops
for select
to authenticated
using (
  exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    where routes.id = stops.route_id
      and routes.status = 'active'
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view route trips" on public.trips;
create policy "Verified students can view route trips"
on public.trips
for select
to authenticated
using (
  status <> 'cancelled'
  and exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    where routes.id = trips.route_id
      and routes.status = 'active'
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view trip seats" on public.seat_capacity;
create policy "Verified students can view trip seats"
on public.seat_capacity
for select
to authenticated
using (
  exists (
    select 1
    from public.trips
    join public.routes on routes.id = trips.route_id
    join public.students on students.college_id = routes.college_id
    where trips.id = seat_capacity.trip_id
      and routes.status = 'active'
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view route operators" on public.operators;
create policy "Verified students can view route operators"
on public.operators
for select
to authenticated
using (
  exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    where routes.operator_id = operators.id
      and routes.status = 'active'
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view route vehicles" on public.vehicles;
create policy "Verified students can view route vehicles"
on public.vehicles
for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    where routes.operator_id = vehicles.operator_id
      and routes.status = 'active'
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);
