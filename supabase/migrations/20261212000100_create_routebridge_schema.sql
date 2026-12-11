create type public.user_role as enum (
  'student',
  'parent_guardian',
  'operator',
  'driver',
  'college_admin',
  'partner_admin',
  'public_transport_admin',
  'super_admin'
);

create type public.verification_status as enum ('pending', 'verified', 'rejected');
create type public.partnership_status as enum ('requested', 'active', 'suspended', 'rejected', 'expired');
create type public.vehicle_status as enum ('active', 'inactive', 'maintenance');
create type public.route_status as enum ('active', 'inactive');
create type public.trip_status as enum ('scheduled', 'boarding', 'in_progress', 'completed', 'cancelled');
create type public.booking_status as enum (
  'requested',
  'approved',
  'boarded',
  'completed',
  'rejected',
  'waitlisted',
  'cancelled',
  'no_show'
);
create type public.missed_bus_status as enum ('open', 'matching', 'resolved', 'expired', 'cancelled');
create type public.recommendation_type as enum (
  'same_college',
  'partner_college',
  'emergency_transport',
  'public_transport',
  'admin_help'
);
create type public.recommendation_status as enum ('available', 'selected', 'unavailable');
create type public.approval_status as enum ('pending', 'approved', 'rejected');
create type public.incident_status as enum ('open', 'investigating', 'resolved', 'closed');

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  full_name text not null,
  email text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  address text not null,
  city text not null,
  latitude double precision,
  longitude double precision,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint colleges_coordinates_check check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create table public.students (
  user_id uuid primary key references public.users(id) on delete cascade,
  college_id uuid not null references public.colleges(id),
  student_number text not null,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, student_number)
);

create table public.parents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  student_user_id uuid not null unique references public.students(user_id) on delete cascade,
  relationship text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.operators (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_email text,
  contact_phone text,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators(id),
  registration_number text not null unique,
  name text not null,
  seat_capacity integer not null,
  status public.vehicle_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_seat_capacity_check check (seat_capacity > 0)
);

create table public.drivers (
  user_id uuid primary key references public.users(id) on delete cascade,
  operator_id uuid not null references public.operators(id),
  license_number text not null unique,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.college_partnerships (
  id uuid primary key default gen_random_uuid(),
  source_college_id uuid not null references public.colleges(id),
  partner_college_id uuid not null references public.colleges(id),
  status public.partnership_status not null default 'requested',
  requested_by uuid references public.users(id),
  approved_by uuid references public.users(id),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_college_id, partner_college_id),
  constraint college_partnerships_distinct_colleges_check check (source_college_id <> partner_college_id)
);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id),
  operator_id uuid not null references public.operators(id),
  name text not null,
  origin_name text not null,
  destination_name text not null,
  estimated_duration_minutes integer not null,
  fare numeric(10, 2),
  status public.route_status not null default 'inactive',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint routes_duration_check check (estimated_duration_minutes > 0),
  constraint routes_fare_check check (fare is null or fare >= 0)
);

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  name text not null,
  sequence_number integer not null,
  latitude double precision,
  longitude double precision,
  scheduled_arrival_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_id, sequence_number),
  constraint stops_sequence_check check (sequence_number > 0),
  constraint stops_coordinates_check check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id),
  vehicle_id uuid not null references public.vehicles(id),
  driver_user_id uuid references public.drivers(user_id),
  service_date date not null,
  departure_time time not null,
  status public.trip_status not null default 'scheduled',
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_id, service_date, departure_time)
);

create table public.seat_capacity (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  total_seats integer not null,
  available_seats integer not null,
  reserved_seats integer not null default 0,
  boarded_seats integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint seat_capacity_total_check check (total_seats > 0),
  constraint seat_capacity_available_check check (available_seats between 0 and total_seats),
  constraint seat_capacity_reserved_check check (reserved_seats between 0 and total_seats),
  constraint seat_capacity_boarded_check check (boarded_seats between 0 and total_seats)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default concat('RB-', upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  student_user_id uuid not null references public.students(user_id),
  trip_id uuid not null references public.trips(id),
  pickup_stop_id uuid not null references public.stops(id),
  dropoff_stop_id uuid references public.stops(id),
  status public.booking_status not null default 'requested',
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  boarded_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_different_stops_check check (dropoff_stop_id is null or pickup_stop_id <> dropoff_stop_id)
);

create table public.missed_bus_requests (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references public.students(user_id),
  original_trip_id uuid not null references public.trips(id),
  pickup_stop_id uuid references public.stops(id),
  status public.missed_bus_status not null default 'open',
  reason text,
  requested_at timestamptz not null default now(),
  resolved_booking_id uuid references public.bookings(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.public_transport_routes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider_name text not null,
  mode text not null,
  fare_min numeric(10, 2),
  fare_max numeric(10, 2),
  status public.route_status not null default 'active',
  service_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_transport_routes_fare_check check (
    (fare_min is null or fare_min >= 0)
    and (fare_max is null or fare_max >= 0)
    and (fare_min is null or fare_max is null or fare_max >= fare_min)
  )
);

create table public.public_transport_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.public_transport_routes(id) on delete cascade,
  name text not null,
  sequence_number integer not null,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_id, sequence_number),
  constraint public_transport_stops_sequence_check check (sequence_number > 0),
  constraint public_transport_stops_coordinates_check check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  )
);

create table public.alternative_recommendations (
  id uuid primary key default gen_random_uuid(),
  missed_bus_request_id uuid not null references public.missed_bus_requests(id) on delete cascade,
  recommendation_type public.recommendation_type not null,
  trip_id uuid references public.trips(id),
  public_transport_route_id uuid references public.public_transport_routes(id),
  score numeric(5, 4),
  rank integer not null,
  reason text not null,
  status public.recommendation_status not null default 'available',
  created_at timestamptz not null default now(),
  constraint alternative_recommendations_reference_check check (
    (recommendation_type = 'public_transport' and public_transport_route_id is not null)
    or (recommendation_type <> 'public_transport')
  ),
  constraint alternative_recommendations_score_check check (score is null or score between 0 and 1),
  constraint alternative_recommendations_rank_check check (rank > 0)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.users(id),
  reviewer_id uuid references public.users(id),
  entity_type text not null,
  entity_id uuid not null,
  status public.approval_status not null default 'pending',
  notes text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references public.users(id) on delete cascade,
  notification_type text not null,
  title text not null,
  message text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  reported_by_user_id uuid not null references public.users(id),
  trip_id uuid references public.trips(id),
  booking_id uuid references public.bookings(id),
  incident_type text not null,
  severity text not null,
  description text not null,
  status public.incident_status not null default 'open',
  resolved_by uuid references public.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.create_trip_seat_capacity()
returns trigger
language plpgsql
as $$
declare
  vehicle_seats integer;
begin
  select seat_capacity into vehicle_seats
  from public.vehicles
  where id = new.vehicle_id;

  insert into public.seat_capacity (trip_id, total_seats, available_seats)
  values (new.id, vehicle_seats, vehicle_seats);

  return new;
end;
$$;

create or replace function public.rebuild_trip_seat_capacity(target_trip_id uuid)
returns void
language plpgsql
as $$
declare
  total_seats_value integer;
  reserved_seats_value integer;
  boarded_seats_value integer;
begin
  select total_seats into total_seats_value
  from public.seat_capacity
  where trip_id = target_trip_id
  for update;

  if total_seats_value is null then
    raise exception 'Seat capacity is missing for trip %', target_trip_id;
  end if;

  select count(*) filter (where status in ('approved', 'boarded', 'completed', 'no_show')),
    count(*) filter (where status in ('boarded', 'completed'))
  into reserved_seats_value, boarded_seats_value
  from public.bookings
  where trip_id = target_trip_id;

  if reserved_seats_value > total_seats_value then
    raise exception 'Trip % has no available seats', target_trip_id;
  end if;

  update public.seat_capacity
  set available_seats = total_seats_value - reserved_seats_value,
      reserved_seats = reserved_seats_value,
      boarded_seats = boarded_seats_value,
      updated_at = now()
  where trip_id = target_trip_id;
end;
$$;

create or replace function public.sync_trip_seat_capacity()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    perform public.rebuild_trip_seat_capacity(old.trip_id);
    return old;
  end if;

  perform public.rebuild_trip_seat_capacity(new.trip_id);

  if tg_op = 'UPDATE' and old.trip_id <> new.trip_id then
    perform public.rebuild_trip_seat_capacity(old.trip_id);
  end if;

  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row execute function public.set_updated_at();

create trigger colleges_set_updated_at
before update on public.colleges
for each row execute function public.set_updated_at();

create trigger students_set_updated_at
before update on public.students
for each row execute function public.set_updated_at();

create trigger parents_set_updated_at
before update on public.parents
for each row execute function public.set_updated_at();

create trigger operators_set_updated_at
before update on public.operators
for each row execute function public.set_updated_at();

create trigger vehicles_set_updated_at
before update on public.vehicles
for each row execute function public.set_updated_at();

create trigger drivers_set_updated_at
before update on public.drivers
for each row execute function public.set_updated_at();

create trigger college_partnerships_set_updated_at
before update on public.college_partnerships
for each row execute function public.set_updated_at();

create trigger routes_set_updated_at
before update on public.routes
for each row execute function public.set_updated_at();

create trigger stops_set_updated_at
before update on public.stops
for each row execute function public.set_updated_at();

create trigger trips_set_updated_at
before update on public.trips
for each row execute function public.set_updated_at();

create trigger bookings_set_updated_at
before update on public.bookings
for each row execute function public.set_updated_at();

create trigger missed_bus_requests_set_updated_at
before update on public.missed_bus_requests
for each row execute function public.set_updated_at();

create trigger public_transport_routes_set_updated_at
before update on public.public_transport_routes
for each row execute function public.set_updated_at();

create trigger public_transport_stops_set_updated_at
before update on public.public_transport_stops
for each row execute function public.set_updated_at();

create trigger approvals_set_updated_at
before update on public.approvals
for each row execute function public.set_updated_at();

create trigger incidents_set_updated_at
before update on public.incidents
for each row execute function public.set_updated_at();

create trigger trips_create_seat_capacity
after insert on public.trips
for each row execute function public.create_trip_seat_capacity();

create trigger bookings_sync_seat_capacity
after insert or update or delete on public.bookings
for each row execute function public.sync_trip_seat_capacity();

create index students_college_id_idx on public.students(college_id);
create index vehicles_operator_id_idx on public.vehicles(operator_id);
create index drivers_operator_id_idx on public.drivers(operator_id);
create index routes_college_id_idx on public.routes(college_id);
create index routes_operator_id_idx on public.routes(operator_id);
create index stops_route_id_idx on public.stops(route_id);
create index trips_service_date_status_idx on public.trips(service_date, status);
create index trips_driver_user_id_idx on public.trips(driver_user_id);
create index bookings_student_user_id_idx on public.bookings(student_user_id);
create index bookings_trip_id_status_idx on public.bookings(trip_id, status);
create index missed_bus_requests_student_user_id_idx on public.missed_bus_requests(student_user_id);
create index alternative_recommendations_request_id_idx on public.alternative_recommendations(missed_bus_request_id);
create index notifications_recipient_read_idx on public.notifications(recipient_user_id, read_at);
create index incidents_trip_id_status_idx on public.incidents(trip_id, status);
create index audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);

create unique index college_partnerships_unique_pair_idx
on public.college_partnerships (least(source_college_id, partner_college_id), greatest(source_college_id, partner_college_id));

create unique index bookings_one_active_per_student_trip_idx
on public.bookings (student_user_id, trip_id)
where status in ('requested', 'approved', 'boarded', 'waitlisted');
