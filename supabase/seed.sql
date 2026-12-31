begin;

set local timezone = 'Asia/Karachi';

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'student.one@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'student.two@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'parent.one@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'admin.northbridge@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'admin.eastfield@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000006', 'authenticated', 'authenticated', 'driver.one@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000007', 'authenticated', 'authenticated', 'super.admin@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4Kq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000008', 'authenticated', 'authenticated', 'operator.one@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('10000000-0000-0000-0000-000000000009', 'authenticated', 'authenticated', 'public.transport@routebridge.demo', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llCqNym4EJ5cKq1fC1Z3e', now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}')
on conflict (id) do nothing;

insert into public.users (id, role, full_name, email)
values
  ('10000000-0000-0000-0000-000000000001', 'student', 'Aarav Khan', 'student.one@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000002', 'student', 'Maya Singh', 'student.two@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000003', 'parent_guardian', 'Nadia Khan', 'parent.one@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000004', 'college_admin', 'Northbridge Admin', 'admin.northbridge@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000005', 'partner_admin', 'Eastfield Admin', 'admin.eastfield@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000006', 'driver', 'Imran Shah', 'driver.one@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000007', 'super_admin', 'RouteBridge Admin', 'super.admin@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000008', 'operator', 'CampusLink Operator', 'operator.one@routebridge.demo'),
  ('10000000-0000-0000-0000-000000000009', 'public_transport_admin', 'Public Transport Admin', 'public.transport@routebridge.demo')
on conflict (id) do nothing;

insert into public.colleges (id, name, code, address, city, latitude, longitude, verification_status)
values
  ('20000000-0000-0000-0000-000000000001', 'Northbridge College', 'NBC', 'Northbridge Campus Road', 'RouteBridge Demo Zone', 24.8600, 67.0000, 'verified'),
  ('20000000-0000-0000-0000-000000000002', 'Eastfield Institute', 'EFI', 'Eastfield Academic Avenue', 'RouteBridge Demo Zone', 24.8700, 67.0150, 'verified')
on conflict (id) do nothing;

insert into public.students (user_id, college_id, student_number, verification_status)
values
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'NBC-2026-001', 'verified'),
  ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'EFI-2026-001', 'verified')
on conflict (user_id) do nothing;

insert into public.parents (id, user_id, student_user_id, relationship)
values ('21000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Parent')
on conflict (id) do nothing;

insert into public.operators (id, name, contact_email, contact_phone, verification_status)
values ('30000000-0000-0000-0000-000000000001', 'CampusLink Transit', 'operations@campuslink.demo', '+92-300-0000001', 'verified')
on conflict (id) do nothing;

insert into public.vehicles (id, operator_id, registration_number, name, seat_capacity, status)
values
  ('31000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'RB-NBC-001', 'CampusLink Shuttle One', 20, 'active'),
  ('31000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'RB-NBC-002', 'CampusLink Shuttle Two', 18, 'active'),
  ('31000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'RB-EFI-001', 'CampusLink Shuttle Three', 24, 'maintenance')
on conflict (id) do nothing;

insert into public.drivers (user_id, operator_id, license_number, verification_status)
values ('10000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', 'RB-LIC-0001', 'verified')
on conflict (user_id) do nothing;

insert into public.college_partnerships (id, source_college_id, partner_college_id, status, requested_by, approved_by, approved_at)
values (
  '40000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000002',
  'active',
  '10000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000005',
  now()
)
on conflict (id) do nothing;

insert into public.routes (id, college_id, operator_id, name, origin_name, destination_name, estimated_duration_minutes, fare, status)
values
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Northbridge Main Route', 'Northbridge Residential Gate', 'Northbridge College', 28, 80, 'active'),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Northbridge Express Route', 'Northbridge Market Stop', 'Northbridge College', 20, 100, 'active'),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Eastfield Partner Route', 'Eastfield Main Gate', 'Northbridge College', 32, 120, 'active'),
  ('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'Eastfield Main Route', 'Eastfield Residential Gate', 'Eastfield Institute', 25, 80, 'active'),
  ('50000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Northbridge Closed Route', 'Northbridge West Gate', 'Northbridge College', 30, 90, 'inactive')
on conflict (id) do nothing;

insert into public.stops (id, route_id, name, sequence_number, latitude, longitude, scheduled_arrival_time)
values
  ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'Northbridge Residential Gate', 1, 24.8500, 66.9900, '07:25'),
  ('51000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 'Central Library Stop', 2, 24.8550, 66.9960, '07:35'),
  ('51000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000001', 'Northbridge College Gate', 3, 24.8600, 67.0000, '07:53'),
  ('52000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'Northbridge Market Stop', 1, 24.8520, 66.9980, '08:00'),
  ('52000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'Civic Center Stop', 2, 24.8570, 67.0020, '08:08'),
  ('52000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000002', 'Northbridge College Gate', 3, 24.8600, 67.0000, '08:20'),
  ('53000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000003', 'Eastfield Main Gate', 1, 24.8700, 67.0150, '07:10'),
  ('53000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000003', 'Eastfield Junction', 2, 24.8680, 67.0090, '07:20'),
  ('53000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'Northbridge College Gate', 3, 24.8600, 67.0000, '07:42'),
  ('54000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000004', 'Eastfield Residential Gate', 1, 24.8800, 67.0200, '07:30'),
  ('54000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 'Eastfield Junction', 2, 24.8750, 67.0170, '07:40'),
  ('54000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000004', 'Eastfield Institute Gate', 3, 24.8700, 67.0150, '07:55'),
  ('55000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000005', 'Northbridge West Gate', 1, 24.8650, 66.9850, '07:35'),
  ('55000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000005', 'Old Town Stop', 2, 24.8620, 66.9920, '07:45'),
  ('55000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000005', 'Northbridge College Gate', 3, 24.8600, 67.0000, '08:05')
on conflict (id) do nothing;

update public.users set college_id = '20000000-0000-0000-0000-000000000001'
where id = '10000000-0000-0000-0000-000000000004' and college_id is null;
update public.users set college_id = '20000000-0000-0000-0000-000000000002'
where id = '10000000-0000-0000-0000-000000000005' and college_id is null;
update public.operators set owner_user_id = '10000000-0000-0000-0000-000000000008'
where id = '30000000-0000-0000-0000-000000000001' and owner_user_id is null;

insert into public.routes (id, college_id, operator_id, name, origin_name, destination_name, estimated_duration_minutes, fare, status, is_emergency)
values ('50000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Northbridge Emergency Shuttle', 'Civic Center Stop', 'Northbridge College', 16, 150, 'active', true)
on conflict (id) do nothing;

insert into public.stops (id, route_id, name, sequence_number, latitude, longitude, scheduled_arrival_time)
values
  ('56000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000006', 'Civic Center Stop', 1, 24.857, 67.002, '08:25'),
  ('56000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000006', 'Northbridge College Gate', 2, 24.86, 67, '08:41')
on conflict (id) do nothing;

insert into public.trips (id, route_id, vehicle_id, driver_user_id, service_date, departure_time, status, started_at)
values
  ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', current_date, '07:25', 'in_progress', now()),
  ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000006', current_date, '08:00', 'scheduled', null),
  ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', '31000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000006', current_date, '07:10', 'scheduled', null),
  ('60000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000004', '31000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', current_date, '07:30', 'scheduled', null),
  ('60000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000005', '31000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', current_date, '07:35', 'cancelled', null),
  ('60000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000006', '31000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000006', current_date, '08:25', 'scheduled', null)
on conflict (id) do nothing;

insert into public.bookings (id, student_user_id, trip_id, pickup_stop_id, dropoff_stop_id, status, approved_at, boarded_at)
values
  ('70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000003', 'boarded', now(), now()),
  ('70000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000003', '53000000-0000-0000-0000-000000000001', '53000000-0000-0000-0000-000000000003', 'approved', now(), null),
  ('70000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', '52000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000003', 'requested', null, null)
on conflict (id) do nothing;

insert into public.public_transport_routes (id, name, provider_name, mode, fare_min, fare_max, status, service_notes)
values ('80000000-0000-0000-0000-000000000001', 'Demo City Connector', 'Public Transit Demo', 'bus', 40, 80, 'active', 'Seeded public transport fallback for the demo zone')
on conflict (id) do nothing;

insert into public.public_transport_stops (id, route_id, name, sequence_number, latitude, longitude)
values
  ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', 'Central Library Stop', 1, 24.8550, 66.9960),
  ('81000000-0000-0000-0000-000000000002', '80000000-0000-0000-0000-000000000001', 'Eastfield Junction', 2, 24.8680, 67.0090),
  ('81000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001', 'Northbridge College Gate', 3, 24.8600, 67.0000)
on conflict (id) do nothing;

insert into public.missed_bus_requests (id, student_user_id, original_trip_id, pickup_stop_id, status, reason)
values ('90000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000001', 'expired', 'Student missed the scheduled shuttle')
on conflict (id) do nothing;

insert into public.alternative_recommendations (id, missed_bus_request_id, recommendation_type, trip_id, public_transport_route_id, score, rank, reason, status)
values
  ('91000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', 'same_college', '60000000-0000-0000-0000-000000000002', null, 0.9200, 1, 'Same college route with available capacity', 'available'),
  ('91000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000001', 'partner_college', '60000000-0000-0000-0000-000000000003', null, 0.7800, 2, 'Active partner college route serving the demo zone', 'available'),
  ('91000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000001', 'public_transport', null, '80000000-0000-0000-0000-000000000001', 0.5400, 3, 'Public transport fallback route', 'available'),
  ('91000000-0000-0000-0000-000000000004', '90000000-0000-0000-0000-000000000001', 'admin_help', null, null, 0.2000, 4, 'Contact college admin for emergency support', 'available')
on conflict (id) do nothing;

insert into public.approvals (id, requested_by, reviewer_id, entity_type, entity_id, status, notes, decided_at)
values
  ('a0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 'booking', '70000000-0000-0000-0000-000000000001', 'approved', 'Approved for the current active trip', now()),
  ('a0000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', null, 'missed_bus_request', '90000000-0000-0000-0000-000000000001', 'pending', 'Awaiting student selection', null)
on conflict (id) do nothing;

insert into public.notifications (id, recipient_user_id, notification_type, title, message, data)
values
  ('b0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'booking_approved', 'Booking approved', 'Your RouteBridge shuttle booking has been approved.', '{"bookingId":"70000000-0000-0000-0000-000000000001"}'),
  ('b0000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000006', 'trip_manifest_ready', 'Trip manifest ready', 'The manifest for the current Northbridge trip is available.', '{"tripId":"60000000-0000-0000-0000-000000000001"}')
on conflict (id) do nothing;

insert into public.incidents (id, reported_by_user_id, trip_id, incident_type, severity, description, status)
values ('c0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', '60000000-0000-0000-0000-000000000001', 'delay', 'low', 'Demo trip delayed by five minutes at Central Library Stop.', 'open')
on conflict (id) do nothing;

insert into public.audit_logs (id, actor_id, action, entity_type, entity_id, metadata)
values ('d0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000007', 'seed_demo_data', 'system', null, '{"scope":"mvp"}')
on conflict (id) do nothing;

commit;
