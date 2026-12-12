create or replace function public.request_booking(
  p_recommendation_id uuid,
  p_pickup_stop_id uuid default null
)
returns table (
  result_type text,
  booking_id uuid,
  booking_code text,
  booking_status public.booking_status,
  approval_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := auth.uid();
  recommendation_row public.alternative_recommendations%rowtype;
  trip_row public.trips%rowtype;
  seat_row public.seat_capacity%rowtype;
  booking_row public.bookings%rowtype;
  approval_row public.approvals%rowtype;
  next_status public.booking_status;
begin
  if actor_id is null then
    raise exception 'Authentication is required';
  end if;

  select alternative_recommendations.*
  into recommendation_row
  from public.alternative_recommendations
  join public.missed_bus_requests
    on missed_bus_requests.id = alternative_recommendations.missed_bus_request_id
  join public.students
    on students.user_id = missed_bus_requests.student_user_id
  where alternative_recommendations.id = p_recommendation_id
    and missed_bus_requests.student_user_id = actor_id
    and missed_bus_requests.status in ('open', 'matching')
    and students.verification_status = 'verified';

  if not found then
    raise exception 'The selected recommendation is not available for this student';
  end if;

  if recommendation_row.status <> 'available' then
    raise exception 'The selected recommendation is no longer available';
  end if;

  if recommendation_row.recommendation_type in ('public_transport', 'admin_help') then
    raise exception 'This recommendation is information-only and cannot create a booking';
  end if;

  if recommendation_row.recommendation_type = 'emergency_transport' then
    insert into public.approvals (requested_by, entity_type, entity_id, status, notes)
    values (
      actor_id,
      'emergency_transport',
      recommendation_row.id,
      'pending',
      'Student requested admin approval for emergency transport.'
    )
    returning * into approval_row;

    update public.alternative_recommendations
    set status = 'selected'
    where id = recommendation_row.id;

    return query
    select
      'approval'::text,
      null::uuid,
      null::text,
      null::public.booking_status,
      approval_row.id;
    return;
  end if;

  if recommendation_row.trip_id is null then
    raise exception 'The selected shuttle recommendation has no trip';
  end if;

  select *
  into trip_row
  from public.trips
  where id = recommendation_row.trip_id
    and status in ('scheduled', 'boarding', 'in_progress');

  if not found then
    raise exception 'The selected trip is no longer active';
  end if;

  if p_pickup_stop_id is null then
    raise exception 'Select a pickup stop';
  end if;

  if not exists (
    select 1
    from public.stops
    where stops.id = p_pickup_stop_id
      and stops.route_id = trip_row.route_id
  ) then
    raise exception 'The selected pickup stop does not belong to this trip';
  end if;

  if exists (
    select 1
    from public.bookings
    where student_user_id = actor_id
      and trip_id = recommendation_row.trip_id
      and status in ('requested', 'approved', 'boarded', 'waitlisted')
  ) then
    raise exception 'You already have an active booking request for this trip';
  end if;

  select *
  into seat_row
  from public.seat_capacity
  where trip_id = recommendation_row.trip_id
  for update;

  if not found then
    raise exception 'Seat capacity is not available for this trip';
  end if;

  next_status := case
    when seat_row.available_seats > 0 then 'requested'::public.booking_status
    else 'waitlisted'::public.booking_status
  end;

  insert into public.bookings (student_user_id, trip_id, pickup_stop_id, status)
  values (actor_id, recommendation_row.trip_id, p_pickup_stop_id, next_status)
  returning * into booking_row;

  insert into public.approvals (requested_by, entity_type, entity_id, status, notes)
  values (
    actor_id,
    'booking',
    booking_row.id,
    'pending',
    'Student requested approval for a fallback shuttle seat.'
  );

  update public.alternative_recommendations
  set status = 'selected'
  where id = recommendation_row.id;

  return query
  select
    'booking'::text,
    booking_row.id,
    booking_row.booking_code,
    booking_row.status,
    null::uuid;
end;
$$;

create or replace function public.get_booking_requests()
returns table (
  booking_id uuid,
  booking_code text,
  student_name text,
  student_number text,
  trip_id uuid,
  route_name text,
  pickup_stop_name text,
  departure_time time,
  booking_status public.booking_status,
  requested_at timestamptz,
  available_seats integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
begin
  select role into actor_role from public.users where id = auth.uid();

  if actor_role is null or actor_role not in ('college_admin', 'operator') then
    raise exception 'Only college admins and operators can review booking requests';
  end if;

  return query
  select
    b.id,
    b.booking_code,
    u.full_name,
    s.student_number,
    t.id,
    r.name,
    pickup.name,
    t.departure_time,
    b.status,
    b.requested_at,
    capacity.available_seats
  from public.bookings b
  join public.students s on s.user_id = b.student_user_id
  join public.users u on u.id = b.student_user_id
  join public.trips t on t.id = b.trip_id
  join public.routes r on r.id = t.route_id
  join public.stops pickup on pickup.id = b.pickup_stop_id
  join public.seat_capacity capacity on capacity.trip_id = b.trip_id
  where b.status in ('requested', 'waitlisted')
  order by b.requested_at;
end;
$$;

create or replace function public.review_booking_request(
  p_booking_id uuid,
  p_decision text,
  p_rejection_reason text default null
)
returns table (
  booking_status public.booking_status,
  available_seats integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := auth.uid();
  actor_role public.user_role;
  booking_row public.bookings%rowtype;
  seat_row public.seat_capacity%rowtype;
  final_status public.booking_status;
  final_available_seats integer;
  reason_value text := nullif(trim(coalesce(p_rejection_reason, '')), '');
begin
  select role into actor_role from public.users where id = actor_id;

  if actor_role is null or actor_role not in ('college_admin', 'operator') then
    raise exception 'Only college admins and operators can review booking requests';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Booking decision must be approved or rejected';
  end if;

  if p_decision = 'rejected' and reason_value is null then
    raise exception 'A rejection reason is required';
  end if;

  select * into booking_row
  from public.bookings
  where id = p_booking_id
  for update;

  if not found or booking_row.status not in ('requested', 'waitlisted') then
    raise exception 'This booking is no longer awaiting review';
  end if;

  if p_decision = 'rejected' then
    update public.bookings
    set status = 'rejected', rejection_reason = reason_value
    where id = booking_row.id;

    update public.approvals
    set reviewer_id = actor_id,
        status = 'rejected',
        notes = reason_value,
        decided_at = now()
    where entity_type = 'booking'
      and entity_id = booking_row.id
      and status = 'pending';

    if not found then
      insert into public.approvals (requested_by, reviewer_id, entity_type, entity_id, status, notes, decided_at)
      values (booking_row.student_user_id, actor_id, 'booking', booking_row.id, 'rejected', reason_value, now());
    end if;

    return query select 'rejected'::public.booking_status, null::integer;
    return;
  end if;

  select * into seat_row
  from public.seat_capacity
  where trip_id = booking_row.trip_id
  for update;

  if not found then
    raise exception 'Seat capacity is missing for this trip';
  end if;

  if seat_row.available_seats <= 0 then
    update public.bookings
    set status = 'waitlisted'
    where id = booking_row.id;

    return query select 'waitlisted'::public.booking_status, seat_row.available_seats;
    return;
  end if;

  update public.bookings
  set status = 'approved', approved_at = now(), rejection_reason = null
  where id = booking_row.id;

  update public.approvals
  set reviewer_id = actor_id,
      status = 'approved',
      notes = 'Booking approved.',
      decided_at = now()
  where entity_type = 'booking'
    and entity_id = booking_row.id
    and status = 'pending';

  if not found then
    insert into public.approvals (requested_by, reviewer_id, entity_type, entity_id, status, notes, decided_at)
    values (booking_row.student_user_id, actor_id, 'booking', booking_row.id, 'approved', 'Booking approved.', now());
  end if;

  select status into final_status from public.bookings where id = booking_row.id;
  select available_seats into final_available_seats from public.seat_capacity where trip_id = booking_row.trip_id;

  return query select final_status, final_available_seats;
end;
$$;

create or replace function public.cancel_booking(p_booking_id uuid)
returns public.booking_status
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
begin
  select * into booking_row
  from public.bookings
  where id = p_booking_id
    and student_user_id = auth.uid()
  for update;

  if not found or booking_row.status not in ('requested', 'approved', 'waitlisted') then
    raise exception 'This booking cannot be cancelled';
  end if;

  update public.bookings
  set status = 'cancelled', cancelled_at = now()
  where id = booking_row.id;

  return 'cancelled'::public.booking_status;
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
    and t.service_date >= current_date
  order by t.service_date, t.departure_time;
end;
$$;

create or replace function public.get_driver_manifest(p_trip_id uuid)
returns table (
  booking_id uuid,
  booking_code text,
  student_name text,
  student_number text,
  pickup_stop_name text,
  dropoff_stop_name text,
  booking_status public.booking_status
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
    raise exception 'Only verified drivers can view a manifest';
  end if;

  if not exists (
    select 1 from public.trips
    where id = p_trip_id and driver_user_id = auth.uid()
  ) then
    raise exception 'This trip is not assigned to the current driver';
  end if;

  return query
  select
    b.id,
    b.booking_code,
    u.full_name,
    s.student_number,
    pickup.name,
    dropoff.name,
    b.status
  from public.bookings b
  join public.students s on s.user_id = b.student_user_id
  join public.users u on u.id = b.student_user_id
  join public.stops pickup on pickup.id = b.pickup_stop_id
  left join public.stops dropoff on dropoff.id = b.dropoff_stop_id
  where b.trip_id = p_trip_id
    and b.status in ('approved', 'boarded', 'completed', 'no_show')
  order by pickup.sequence_number, u.full_name;
end;
$$;

create or replace function public.start_driver_trip(p_trip_id uuid)
returns public.trip_status
language plpgsql
security definer
set search_path = public
as $$
declare
  trip_status_value public.trip_status;
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can start trips';
  end if;

  select status into trip_status_value
  from public.trips
  where id = p_trip_id and driver_user_id = auth.uid()
  for update;

  if not found then
    raise exception 'This trip is not assigned to the current driver';
  end if;

  if trip_status_value = 'scheduled' then
    update public.trips
    set status = 'boarding', started_at = now()
    where id = p_trip_id;
    return 'boarding'::public.trip_status;
  end if;

  if trip_status_value in ('boarding', 'in_progress') then
    return trip_status_value;
  end if;

  raise exception 'This trip cannot be started from its current status';
end;
$$;

create or replace function public.complete_driver_trip(p_trip_id uuid)
returns public.trip_status
language plpgsql
security definer
set search_path = public
as $$
declare
  trip_status_value public.trip_status;
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can complete trips';
  end if;

  select status into trip_status_value
  from public.trips
  where id = p_trip_id and driver_user_id = auth.uid()
  for update;

  if not found or trip_status_value not in ('boarding', 'in_progress') then
    raise exception 'This trip cannot be completed from its current status';
  end if;

  update public.trips
  set status = 'completed', completed_at = now()
  where id = p_trip_id;

  return 'completed'::public.trip_status;
end;
$$;

create or replace function public.mark_booking_boarded(p_booking_id uuid)
returns public.booking_status
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
  trip_status_value public.trip_status;
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can update boarding status';
  end if;

  select b.* into booking_row
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  where b.id = p_booking_id and t.driver_user_id = auth.uid()
  for update;

  if not found then
    raise exception 'This passenger is not assigned to the current driver';
  end if;

  select status into trip_status_value from public.trips where id = booking_row.trip_id;

  if trip_status_value not in ('boarding', 'in_progress') or booking_row.status <> 'approved' then
    raise exception 'Only approved passengers on an active trip can be boarded';
  end if;

  update public.bookings
  set status = 'boarded', boarded_at = now()
  where id = booking_row.id;

  return 'boarded'::public.booking_status;
end;
$$;

create or replace function public.mark_booking_completed(p_booking_id uuid)
returns public.booking_status
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
  trip_status_value public.trip_status;
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can update drop-off status';
  end if;

  select b.* into booking_row
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  where b.id = p_booking_id and t.driver_user_id = auth.uid()
  for update;

  if not found then
    raise exception 'This passenger is not assigned to the current driver';
  end if;

  select status into trip_status_value from public.trips where id = booking_row.trip_id;

  if trip_status_value not in ('boarding', 'in_progress', 'completed') or booking_row.status <> 'boarded' then
    raise exception 'Only boarded passengers can be marked completed';
  end if;

  update public.bookings
  set status = 'completed', completed_at = now()
  where id = booking_row.id;

  return 'completed'::public.booking_status;
end;
$$;

create or replace function public.mark_booking_no_show(p_booking_id uuid)
returns public.booking_status
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row public.bookings%rowtype;
  trip_status_value public.trip_status;
begin
  if not exists (
    select 1 from public.drivers
    where user_id = auth.uid() and verification_status = 'verified'
  ) then
    raise exception 'Only verified drivers can update no-show status';
  end if;

  select b.* into booking_row
  from public.bookings b
  join public.trips t on t.id = b.trip_id
  where b.id = p_booking_id and t.driver_user_id = auth.uid()
  for update;

  if not found then
    raise exception 'This passenger is not assigned to the current driver';
  end if;

  select status into trip_status_value from public.trips where id = booking_row.trip_id;

  if trip_status_value not in ('boarding', 'in_progress', 'completed') or booking_row.status <> 'approved' then
    raise exception 'Only approved passengers on an active trip can be marked no-show';
  end if;

  update public.bookings
  set status = 'no_show'
  where id = booking_row.id;

  return 'no_show'::public.booking_status;
end;
$$;

revoke all on function public.get_booking_requests() from public;
grant execute on function public.get_booking_requests() to authenticated;
revoke all on function public.review_booking_request(uuid, text, text) from public;
grant execute on function public.review_booking_request(uuid, text, text) to authenticated;
revoke all on function public.cancel_booking(uuid) from public;
grant execute on function public.cancel_booking(uuid) to authenticated;
revoke all on function public.get_driver_trips() from public;
grant execute on function public.get_driver_trips() to authenticated;
revoke all on function public.get_driver_manifest(uuid) from public;
grant execute on function public.get_driver_manifest(uuid) to authenticated;
revoke all on function public.start_driver_trip(uuid) from public;
grant execute on function public.start_driver_trip(uuid) to authenticated;
revoke all on function public.complete_driver_trip(uuid) from public;
grant execute on function public.complete_driver_trip(uuid) to authenticated;
revoke all on function public.mark_booking_boarded(uuid) from public;
grant execute on function public.mark_booking_boarded(uuid) to authenticated;
revoke all on function public.mark_booking_completed(uuid) from public;
grant execute on function public.mark_booking_completed(uuid) to authenticated;
revoke all on function public.mark_booking_no_show(uuid) from public;
grant execute on function public.mark_booking_no_show(uuid) to authenticated;
