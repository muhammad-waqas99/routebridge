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

revoke all on function public.request_booking(uuid, uuid) from public;
grant execute on function public.request_booking(uuid, uuid) to authenticated;
