begin;

update public.vehicles
set registration_number = 'RB-NBC-001',
    name = 'CampusLink Shuttle One',
    seat_capacity = 20,
    status = 'active'
where id = '31000000-0000-0000-0000-000000000001';

update public.vehicles
set registration_number = 'RB-NBC-002',
    name = 'CampusLink Shuttle Two',
    seat_capacity = 18,
    status = 'active'
where id = '31000000-0000-0000-0000-000000000002';

update public.vehicles
set registration_number = 'RB-EFI-001',
    name = 'CampusLink Shuttle Three',
    seat_capacity = 24,
    status = 'maintenance'
where id = '31000000-0000-0000-0000-000000000003';

update public.trips
set vehicle_id = case id
  when '60000000-0000-0000-0000-000000000001' then '31000000-0000-0000-0000-000000000001'::uuid
  when '60000000-0000-0000-0000-000000000002' then '31000000-0000-0000-0000-000000000002'::uuid
  when '60000000-0000-0000-0000-000000000003' then '31000000-0000-0000-0000-000000000002'::uuid
  when '60000000-0000-0000-0000-000000000004' then '31000000-0000-0000-0000-000000000001'::uuid
  else vehicle_id
end
where id in (
  '60000000-0000-0000-0000-000000000001',
  '60000000-0000-0000-0000-000000000002',
  '60000000-0000-0000-0000-000000000003',
  '60000000-0000-0000-0000-000000000004'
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

commit;
