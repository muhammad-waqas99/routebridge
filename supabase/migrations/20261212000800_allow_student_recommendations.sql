grant select, insert on table public.alternative_recommendations to authenticated;
grant select on table public.college_partnerships, public.public_transport_routes to authenticated;

alter table public.alternative_recommendations enable row level security;
alter table public.college_partnerships enable row level security;
alter table public.public_transport_routes enable row level security;

drop policy if exists "Students can view own recommendations" on public.alternative_recommendations;
create policy "Students can view own recommendations"
on public.alternative_recommendations
for select
to authenticated
using (
  exists (
    select 1
    from public.missed_bus_requests
    where missed_bus_requests.id = alternative_recommendations.missed_bus_request_id
      and missed_bus_requests.student_user_id = auth.uid()
  )
);

drop policy if exists "Students can create own recommendations" on public.alternative_recommendations;
create policy "Students can create own recommendations"
on public.alternative_recommendations
for insert
to authenticated
with check (
  exists (
    select 1
    from public.missed_bus_requests
    where missed_bus_requests.id = alternative_recommendations.missed_bus_request_id
      and missed_bus_requests.student_user_id = auth.uid()
  )
);

drop policy if exists "Verified students can view active partnerships" on public.college_partnerships;
create policy "Verified students can view active partnerships"
on public.college_partnerships
for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.students
    where students.user_id = auth.uid()
      and students.college_id = college_partnerships.source_college_id
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view active public transport" on public.public_transport_routes;
create policy "Verified students can view active public transport"
on public.public_transport_routes
for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.students
    where students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view partner routes" on public.routes;
create policy "Verified students can view partner routes"
on public.routes
for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1
    from public.students
    join public.college_partnerships
      on college_partnerships.source_college_id = students.college_id
     and college_partnerships.partner_college_id = routes.college_id
     and college_partnerships.status = 'active'
    where students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view partner trips" on public.trips;
create policy "Verified students can view partner trips"
on public.trips
for select
to authenticated
using (
  status <> 'cancelled'
  and exists (
    select 1
    from public.routes
    join public.students on students.college_id = routes.college_id
    join public.college_partnerships
      on college_partnerships.source_college_id = students.college_id
     and college_partnerships.partner_college_id = routes.college_id
     and college_partnerships.status = 'active'
    where routes.id = trips.route_id
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);

drop policy if exists "Verified students can view partner trip seats" on public.seat_capacity;
create policy "Verified students can view partner trip seats"
on public.seat_capacity
for select
to authenticated
using (
  exists (
    select 1
    from public.trips
    join public.routes on routes.id = trips.route_id
    join public.students on students.college_id = routes.college_id
    join public.college_partnerships
      on college_partnerships.source_college_id = students.college_id
     and college_partnerships.partner_college_id = routes.college_id
     and college_partnerships.status = 'active'
    where trips.id = seat_capacity.trip_id
      and students.user_id = auth.uid()
      and students.verification_status = 'verified'
  )
);
