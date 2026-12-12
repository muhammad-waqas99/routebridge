begin;

do $$
declare
  campus_operator_id uuid;
  verified_driver_user_id uuid;
begin
  select id into campus_operator_id
  from public.operators
  where name = 'CampusLink Transit'
  order by created_at
  limit 1;

  if campus_operator_id is null then
    raise exception 'CampusLink Transit operator is missing';
  end if;

  select d.user_id into verified_driver_user_id
  from public.drivers d
  where d.operator_id = campus_operator_id
    and verification_status = 'verified'
  order by created_at
  limit 1;

  if verified_driver_user_id is null then
    raise exception 'A verified CampusLink driver is missing';
  end if;

  insert into public.college_partnerships (
    id,
    source_college_id,
    partner_college_id,
    status,
    approved_at
  )
  values (
    '40000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000002',
    'active',
    now()
  )
  on conflict (source_college_id, partner_college_id) do update
  set status = 'active', approved_at = coalesce(college_partnerships.approved_at, excluded.approved_at);

  update public.routes
  set college_id = '20000000-0000-0000-0000-000000000002',
      operator_id = campus_operator_id,
      name = 'Eastfield Partner Route',
      origin_name = 'Eastfield Main Gate',
      destination_name = 'Northbridge College',
      estimated_duration_minutes = 32,
      fare = 120,
      status = 'active'
  where id = '50000000-0000-0000-0000-000000000003';

  insert into public.routes (
    id,
    college_id,
    operator_id,
    name,
    origin_name,
    destination_name,
    estimated_duration_minutes,
    fare,
    status
  )
  values (
    '50000000-0000-0000-0000-000000000004',
    '20000000-0000-0000-0000-000000000002',
    campus_operator_id,
    'Eastfield Main Route',
    'Eastfield Residential Gate',
    'Eastfield Institute',
    25,
    80,
    'active'
  )
  on conflict (id) do update
  set college_id = excluded.college_id,
      operator_id = excluded.operator_id,
      name = excluded.name,
      origin_name = excluded.origin_name,
      destination_name = excluded.destination_name,
      estimated_duration_minutes = excluded.estimated_duration_minutes,
      fare = excluded.fare,
      status = excluded.status;

  insert into public.stops (id, route_id, name, sequence_number, latitude, longitude, scheduled_arrival_time)
  values
    ('53000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000003', 'Eastfield Main Gate', 1, 24.8700, 67.0150, '07:10'),
    ('53000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000003', 'Eastfield Junction', 2, 24.8680, 67.0090, '07:20'),
    ('53000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'Northbridge College Gate', 3, 24.8600, 67.0000, '07:42'),
    ('54000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000004', 'Eastfield Residential Gate', 1, 24.8800, 67.0200, '07:30'),
    ('54000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 'Eastfield Junction', 2, 24.8750, 67.0170, '07:40'),
    ('54000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000004', 'Eastfield Institute Gate', 3, 24.8700, 67.0150, '07:55')
  on conflict (id) do update
  set route_id = excluded.route_id,
      name = excluded.name,
      sequence_number = excluded.sequence_number,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      scheduled_arrival_time = excluded.scheduled_arrival_time;

  update public.trips
  set route_id = '50000000-0000-0000-0000-000000000003',
      vehicle_id = '31000000-0000-0000-0000-000000000002',
      driver_user_id = verified_driver_user_id,
      service_date = current_date,
      departure_time = '07:10',
      status = 'scheduled',
      started_at = null,
      completed_at = null
  where id = '60000000-0000-0000-0000-000000000003';

  insert into public.trips (id, route_id, vehicle_id, driver_user_id, service_date, departure_time, status)
  values (
    '60000000-0000-0000-0000-000000000004',
    '50000000-0000-0000-0000-000000000004',
    '31000000-0000-0000-0000-000000000001',
    verified_driver_user_id,
    current_date,
    '07:30',
    'scheduled'
  )
  on conflict (id) do update
  set route_id = excluded.route_id,
      vehicle_id = excluded.vehicle_id,
      driver_user_id = excluded.driver_user_id,
      service_date = excluded.service_date,
      departure_time = excluded.departure_time,
      status = excluded.status;

  update public.trips t
  set driver_user_id = verified_driver_user_id
  from public.vehicles v
  where t.vehicle_id = v.id
    and v.operator_id = campus_operator_id
    and t.driver_user_id is null
    and t.status <> 'cancelled';

  insert into public.public_transport_routes (
    id,
    name,
    provider_name,
    mode,
    fare_min,
    fare_max,
    status,
    service_notes
  )
  values (
    '80000000-0000-0000-0000-000000000001',
    'Demo City Connector',
    'Public Transit Demo',
    'bus',
    40,
    80,
    'active',
    'Information-only public transport fallback for the RouteBridge demo zone.'
  )
  on conflict (id) do update
  set name = excluded.name,
      provider_name = excluded.provider_name,
      mode = excluded.mode,
      fare_min = excluded.fare_min,
      fare_max = excluded.fare_max,
      status = excluded.status,
      service_notes = excluded.service_notes;

  insert into public.public_transport_stops (id, route_id, name, sequence_number, latitude, longitude)
  values
    ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', 'Central Library Stop', 1, 24.8550, 66.9960),
    ('81000000-0000-0000-0000-000000000002', '80000000-0000-0000-0000-000000000001', 'Eastfield Junction', 2, 24.8680, 67.0090),
    ('81000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001', 'Northbridge College Gate', 3, 24.8600, 67.0000)
  on conflict (id) do update
  set route_id = excluded.route_id,
      name = excluded.name,
      sequence_number = excluded.sequence_number,
      latitude = excluded.latitude,
      longitude = excluded.longitude;

  update public.students
  set student_number = 'EFI-2026-001'
  where user_id = '230494b3-bb9a-4d37-be38-62ab939a96dc'
    and college_id = '20000000-0000-0000-0000-000000000002'
    and student_number = 'NBC-2026-001';
end;
$$;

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

commit;
