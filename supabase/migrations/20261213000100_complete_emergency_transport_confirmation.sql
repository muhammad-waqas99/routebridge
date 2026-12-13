create or replace function public.review_emergency_transport(approval_id uuid, decision text, decision_notes text default null)
returns public.approval_status
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  approval_row public.approvals%rowtype;
  recommendation_row public.alternative_recommendations%rowtype;
  request_row public.missed_bus_requests%rowtype;
  trip_row public.trips%rowtype;
  seat_row public.seat_capacity%rowtype;
  booking_row public.bookings%rowtype;
  existing_booking public.bookings%rowtype;
  next_status public.approval_status;
  trip_identifier uuid;
  pickup_stop uuid;
  route_name text;
  origin_name text;
  destination_name text;
  pickup_stop_name text;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('college_admin', 'operator', 'super_admin') then
    raise exception 'Only an approved admin can review emergency transport';
  end if;

  select * into approval_row
  from public.approvals
  where id = approval_id and entity_type = 'emergency_transport'
  for update;

  if not found or approval_row.status <> 'pending' then
    raise exception 'This emergency request is no longer pending';
  end if;

  if decision not in ('approve', 'reject') then
    raise exception 'Invalid emergency transport decision';
  end if;

  select * into recommendation_row
  from public.alternative_recommendations
  where id = approval_row.entity_id
  for update;

  select * into request_row
  from public.missed_bus_requests
  where id = recommendation_row.missed_bus_request_id
  for update;

  if not found then
    raise exception 'The missed-bus request was not found';
  end if;

  next_status := case when decision = 'approve' then 'approved'::public.approval_status else 'rejected'::public.approval_status end;

  if decision = 'approve' then
    trip_identifier := coalesce(recommendation_row.trip_id, request_row.original_trip_id);

    select t.* into trip_row
    from public.trips t
    where t.id = trip_identifier;

    if not found then
      raise exception 'The emergency transport trip was not found';
    end if;

    select * into seat_row
    from public.seat_capacity
    where trip_id = trip_identifier
    for update;

    if not found then
      raise exception 'Seat capacity is not available for this trip';
    end if;

    select b.* into existing_booking
    from public.bookings b
    where b.student_user_id = request_row.student_user_id
      and b.trip_id = trip_identifier
      and b.status in ('requested', 'approved', 'boarded')
    order by b.requested_at desc
    limit 1
    for update;

    if found then
      booking_row := existing_booking;
      if booking_row.status = 'requested' then
        update public.bookings
        set status = 'approved', approved_at = now(), updated_at = now()
        where id = booking_row.id
        returning * into booking_row;
      end if;
    else
      if seat_row.available_seats < 1 then
        raise exception 'No seat is available for this emergency transport request';
      end if;

      pickup_stop := request_row.pickup_stop_id;
      if pickup_stop is null then
        select s.id into pickup_stop
        from public.stops s
        where s.route_id = trip_row.route_id
        order by s.sequence_number
        limit 1;
      end if;

      if pickup_stop is null then
        raise exception 'A pickup stop is required for this emergency transport request';
      end if;

      insert into public.bookings (student_user_id, trip_id, pickup_stop_id, status, requested_at, approved_at)
      values (request_row.student_user_id, trip_identifier, pickup_stop, 'approved', now(), now())
      returning * into booking_row;

      update public.seat_capacity
      set reserved_seats = reserved_seats + 1,
          available_seats = available_seats - 1,
          updated_at = now()
      where trip_id = trip_identifier;
    end if;

    select r.name, r.origin_name, r.destination_name
    into route_name, origin_name, destination_name
    from public.routes r
    where r.id = trip_row.route_id;

    select s.name into pickup_stop_name
    from public.stops s
    where s.id = booking_row.pickup_stop_id;

    select * into seat_row from public.seat_capacity where trip_id = trip_identifier;

    update public.alternative_recommendations
    set status = 'selected', trip_id = trip_identifier
    where id = recommendation_row.id;

    update public.missed_bus_requests
    set status = 'resolved', resolved_booking_id = booking_row.id, resolved_at = now(), updated_at = now()
    where id = request_row.id;

    perform public.notify_user(
      request_row.student_user_id,
      'emergency_transport_approved',
      'Emergency transport approved',
      format('Emergency transport approved. Booking %s. Pickup: %s. Route: %s to %s at %s. Seats: %s of %s available.', booking_row.booking_code, pickup_stop_name, origin_name, destination_name, to_char(trip_row.departure_time, 'HH12:MI AM'), seat_row.available_seats, seat_row.total_seats),
      jsonb_build_object('approvalId', approval_id, 'bookingId', booking_row.id, 'bookingCode', booking_row.booking_code, 'routeName', route_name, 'originName', origin_name, 'destinationName', destination_name, 'pickupStopName', pickup_stop_name, 'availableSeats', seat_row.available_seats, 'totalSeats', seat_row.total_seats)
    );
    perform public.notify_parent(
      request_row.student_user_id,
      'emergency_transport_approved',
      'Emergency transport approved',
      format('The linked student has an approved emergency seat. Booking %s. Pickup: %s. Route: %s to %s at %s.', booking_row.booking_code, pickup_stop_name, origin_name, destination_name, to_char(trip_row.departure_time, 'HH12:MI AM')),
      jsonb_build_object('approvalId', approval_id, 'bookingId', booking_row.id, 'bookingCode', booking_row.booking_code, 'routeName', route_name, 'pickupStopName', pickup_stop_name, 'availableSeats', seat_row.available_seats, 'totalSeats', seat_row.total_seats)
    );
  else
    update public.alternative_recommendations
    set status = 'unavailable'
    where id = recommendation_row.id;

    perform public.notify_user(request_row.student_user_id, 'emergency_transport_rejected', 'Emergency transport rejected', 'Your emergency transport request was rejected. Contact your college admin for further help.', jsonb_build_object('approvalId', approval_id));
    perform public.notify_parent(request_row.student_user_id, 'emergency_transport_rejected', 'Emergency transport rejected', 'The linked student emergency transport request was rejected.', jsonb_build_object('approvalId', approval_id));
  end if;

  update public.approvals
  set reviewer_id = auth.uid(), status = next_status, notes = decision_notes, decided_at = now(), updated_at = now()
  where id = approval_id;

  perform public.write_audit_log('emergency_transport_' || decision, 'approval', approval_id, jsonb_build_object('recommendationId', recommendation_row.id, 'bookingId', case when decision = 'approve' then booking_row.id else null end));
  return next_status;
end;
$$;

grant execute on function public.review_emergency_transport(uuid, text, text) to authenticated;
