begin;

alter table public.routes
  add column if not exists is_emergency boolean not null default false,
  add column if not exists geometry jsonb not null default '[]'::jsonb;
alter table public.public_transport_routes add column if not exists geometry jsonb not null default '[]'::jsonb;
alter table public.bookings add column missed_bus_request_id uuid references public.missed_bus_requests(id);

create function public.student_uses_operator(target_operator uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.routes r join public.students s on s.college_id = r.college_id
    where r.operator_id = target_operator and r.status = 'active'
      and s.user_id = auth.uid() and s.verification_status = 'verified'
  );
$$;

alter policy "Verified students can view route operators" on public.operators
using (public.student_uses_operator(id));

create function public.service_now() returns timestamp
language sql stable as $$ select now() at time zone 'Asia/Karachi' $$;

create function public.expire_my_missed_requests() returns void
language sql security definer set search_path = public as $$
  update public.missed_bus_requests m set status = 'expired'
  from public.trips t
  where m.original_trip_id = t.id and m.student_user_id = auth.uid()
    and m.status in ('open','matching') and t.service_date < public.service_now()::date;
$$;

grant update(status) on public.missed_bus_requests to authenticated;
create policy "Student starts matching" on public.missed_bus_requests
for update to authenticated using (student_user_id = auth.uid() and status = 'open')
with check (student_user_id = auth.uid() and status = 'matching');

create function public.can_review_student(student_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users u join public.students s on s.college_id = u.college_id
    where u.id = auth.uid() and u.role = 'college_admin' and u.is_active and s.user_id = student_id
  );
$$;

create policy "College reviews missed requests" on public.missed_bus_requests
for select to authenticated using (public.can_review_student(student_user_id));
create policy "College reviews emergency recommendations" on public.alternative_recommendations
for select to authenticated using (recommendation_type = 'emergency_transport' and exists (
  select 1 from public.missed_bus_requests m where m.id = missed_bus_request_id and public.can_review_student(m.student_user_id)
));
create policy "Emergency approval visibility" on public.approvals
for select to authenticated using (entity_type = 'emergency_transport' and (requested_by = auth.uid() or public.can_review_student(requested_by)));

create function public.eligible_shuttles(student_id uuid, original_id uuid)
returns table (trip_id uuid, recommendation_type public.recommendation_type, route_name text,
  origin_name text, destination_name text, departure_time time, trip_status public.trip_status,
  available_seats integer, total_seats integer)
language sql stable security definer set search_path = public as $$
  select t.id, case
    when r.is_emergency then 'emergency_transport'::public.recommendation_type
    when r.college_id = s.college_id then 'same_college'::public.recommendation_type
    else 'partner_college'::public.recommendation_type end,
    r.name, r.origin_name, r.destination_name, t.departure_time, t.status, c.available_seats, c.total_seats
  from public.students s
  join public.users u on u.id = s.user_id and u.is_active
  join public.trips t on t.id is distinct from original_id
  join public.routes r on r.id = t.route_id and r.status = 'active'
  join public.operators o on o.id = r.operator_id and o.verification_status = 'verified'
  join public.vehicles v on v.id = t.vehicle_id and v.operator_id = r.operator_id and v.status = 'active'
  join public.drivers d on d.user_id = t.driver_user_id and d.operator_id = r.operator_id and d.verification_status = 'verified'
  join public.seat_capacity c on c.trip_id = t.id
  left join public.trips original on original.id = original_id
  where s.user_id = student_id and s.verification_status = 'verified'
    and t.service_date = public.service_now()::date and t.departure_time > public.service_now()::time
    and t.status in ('scheduled','boarding')
    and (original_id is null or original.service_date = t.service_date)
    and (not r.is_emergency or (
      r.college_id = s.college_id and original.vehicle_id <> t.vehicle_id
      and exists (select 1 from public.stops p where p.route_id = r.id and p.sequence_number = 1)
    ))
    and (r.college_id = s.college_id or exists (
      select 1 from public.college_partnerships p where p.source_college_id = s.college_id
        and p.partner_college_id = r.college_id and p.status = 'active'
        and (p.expires_at is null or p.expires_at > now())
        and (p.allowed_route_ids = '[]'::jsonb or p.allowed_route_ids @> to_jsonb(r.id::text))
    ));
$$;
revoke all on function public.eligible_shuttles(uuid,uuid) from public, anon, authenticated;

create function public.my_partner_departures() returns table (trip_id uuid, route_id uuid)
language sql stable security definer set search_path = public as $$
  select t.id, t.route_id
  from public.eligible_shuttles(auth.uid(), null) e
  join public.trips t on t.id = e.trip_id
  where e.recommendation_type = 'partner_college';
$$;
revoke all on function public.my_partner_departures() from public, anon;
grant execute on function public.my_partner_departures() to authenticated;

create policy "Student sees eligible partner trips" on public.trips for select to authenticated
using (id in (select p.trip_id from public.my_partner_departures() p));
create policy "Student sees eligible partner routes" on public.routes for select to authenticated
using (id in (select p.route_id from public.my_partner_departures() p));
create policy "Student sees eligible partner stops" on public.stops for select to authenticated
using (route_id in (select p.route_id from public.my_partner_departures() p));

create or replace function public.get_verified_candidate_trips(excluded_trip_id uuid)
returns table (trip_id uuid, recommendation_type public.recommendation_type, route_name text,
  origin_name text, destination_name text, departure_time time, trip_status public.trip_status,
  available_seats integer, total_seats integer)
language sql security definer set search_path = public as $$
  select * from public.eligible_shuttles(auth.uid(), excluded_trip_id) e
  where e.available_seats > 0 order by e.recommendation_type, e.departure_time, e.trip_id;
$$;

create function public.reserve_shuttle(target_trip uuid, pickup uuid, request_id uuid default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  seats integer;
  result public.bookings;
  original_id uuid;
begin
  if request_id is not null then
    select original_trip_id into strict original_id from public.missed_bus_requests
    where id = request_id and student_user_id = auth.uid() and status in ('open','matching') for update;
  end if;
  select available_seats into strict seats from public.seat_capacity where trip_id = target_trip for update;
  if not exists (
    select 1 from public.eligible_shuttles(auth.uid(), original_id) e
    join public.trips t on t.id = e.trip_id join public.stops s on s.route_id = t.route_id
    where e.trip_id = target_trip and s.id = pickup and e.recommendation_type <> 'emergency_transport'
  ) then raise exception 'The selected trip is not active'; end if;
  if exists (select 1 from public.bookings where student_user_id = auth.uid() and trip_id = target_trip
    and status in ('requested','approved','boarded','waitlisted')) then
    raise exception 'You already have an active booking request for this trip';
  end if;
  insert into public.bookings(student_user_id, trip_id, pickup_stop_id, status, missed_bus_request_id)
  values (auth.uid(), target_trip, pickup, case when seats > 0 then 'requested' else 'waitlisted' end::public.booking_status, request_id)
  returning * into result;
  return result;
end;
$$;
revoke all on function public.reserve_shuttle(uuid,uuid,uuid) from public, anon, authenticated;

create function public.request_direct_booking(p_trip_id uuid, p_pickup_stop_id uuid)
returns table(result_type text, booking_id uuid, booking_code text, booking_status public.booking_status, approval_id uuid)
language sql security definer set search_path = public as $$
  select 'booking'::text, b.id, b.booking_code, b.status, null::uuid
  from public.reserve_shuttle(p_trip_id, p_pickup_stop_id) b;
$$;
revoke all on function public.request_direct_booking(uuid,uuid) from public, anon;
grant execute on function public.request_direct_booking(uuid,uuid) to authenticated;

create or replace function public.request_booking(p_recommendation_id uuid, p_pickup_stop_id uuid default null)
returns table(result_type text, booking_id uuid, booking_code text, booking_status public.booking_status, approval_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  offer public.alternative_recommendations;
  request public.missed_bus_requests;
  reservation public.bookings;
  pending_id uuid;
begin
  select * into strict offer from public.alternative_recommendations
    where id = p_recommendation_id and status = 'available' for update;
  select * into strict request from public.missed_bus_requests
    where id = offer.missed_bus_request_id and student_user_id = auth.uid() and status in ('open','matching') for update;
  if not exists (select 1 from public.eligible_shuttles(auth.uid(),request.original_trip_id) e
    where e.trip_id = offer.trip_id and e.recommendation_type = offer.recommendation_type
      and (not e.recommendation_type = 'emergency_transport' or e.available_seats > 0))
  then raise exception 'This option is no longer available'; end if;
  if offer.recommendation_type = 'emergency_transport' then
    insert into public.approvals(requested_by,entity_type,entity_id,status)
    values (auth.uid(),'emergency_transport',offer.id,'pending') returning id into pending_id;
  else
    reservation := public.reserve_shuttle(offer.trip_id,p_pickup_stop_id,request.id);
  end if;
  update public.alternative_recommendations set status = 'selected' where id = offer.id;
  return query select case when pending_id is null then 'booking' else 'approval' end,
    reservation.id, reservation.booking_code, reservation.status, pending_id;
end;
$$;

create function public.check_booking_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  original_id uuid;
begin
  if not exists (
    select 1 from public.users u join public.trips t on t.id = new.trip_id
    join public.routes r on r.id = t.route_id join public.operators o on o.id = r.operator_id
    where u.id = auth.uid() and u.is_active and (
      (u.role = 'college_admin' and (u.college_id = r.college_id or public.can_review_student(new.student_user_id)))
      or (u.role = 'operator' and o.owner_user_id = u.id)
    )
  ) then raise exception 'Booking is outside your review scope'; end if;
  if new.status = 'approved' then
    if new.missed_bus_request_id is not null then
      update public.missed_bus_requests set status = 'resolved', resolved_booking_id = new.id, resolved_at = now()
      where id = new.missed_bus_request_id and student_user_id = new.student_user_id and status in ('open','matching')
      returning original_trip_id into strict original_id;
    end if;
    if not exists (select 1 from public.eligible_shuttles(new.student_user_id,original_id) e
      where e.trip_id = new.trip_id and e.available_seats > 0 and e.recommendation_type <> 'emergency_transport')
    then raise exception 'This departure is no longer available'; end if;
  end if;
  return new;
end;
$$;

create trigger validate_booking_review before update of status on public.bookings
for each row when (old.status in ('requested','waitlisted') and new.status in ('approved','rejected'))
execute function public.check_booking_review();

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
  next_status public.approval_status;
  trip_identifier uuid;
  pickup_stop uuid;
  route_name text;
  origin_name text;
  destination_name text;
  pickup_stop_name text;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role is null or actor_role not in ('college_admin', 'operator', 'super_admin') then
    raise exception 'Only an approved admin can review emergency transport';
  end if;

  select * into approval_row
  from public.approvals
  where id = approval_id and entity_type = 'emergency_transport'
  for update;

  if not found or approval_row.status <> 'pending' then
    raise exception 'This emergency request is no longer pending';
  end if;

  if decision is null or decision not in ('approve', 'reject') then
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

  if approval_row.requested_by <> request_row.student_user_id or approval_row.requested_by = auth.uid()
    or recommendation_row.recommendation_type <> 'emergency_transport'
    or (actor_role = 'college_admin' and not public.can_review_student(request_row.student_user_id))
    or (actor_role = 'operator' and not exists (
      select 1 from public.trips t join public.routes r on r.id = t.route_id
      join public.operators o on o.id = r.operator_id
      where t.id = recommendation_row.trip_id and o.owner_user_id = auth.uid()
    )) then raise exception 'Emergency request is outside your review scope'; end if;

  next_status := case when decision = 'approve' then 'approved'::public.approval_status else 'rejected'::public.approval_status end;
  if decision = 'approve' then
    trip_identifier := recommendation_row.trip_id;
    select * into strict trip_row from public.trips where id = trip_identifier for update;
    select * into strict seat_row from public.seat_capacity where trip_id = trip_identifier for update;
    if request_row.status not in ('open','matching') or not exists (
      select 1 from public.eligible_shuttles(request_row.student_user_id,request_row.original_trip_id) e
      where e.trip_id = trip_identifier and e.recommendation_type = 'emergency_transport' and e.available_seats > 0
    ) then raise exception 'Emergency transport is no longer available'; end if;
    if exists (select 1 from public.bookings b where b.student_user_id = request_row.student_user_id
      and b.trip_id = trip_identifier and b.status in ('requested','approved','boarded','waitlisted'))
    then raise exception 'Student already has a booking on this trip'; end if;

    select s.id into strict pickup_stop from public.stops s
    where s.route_id = trip_row.route_id and s.sequence_number = 1;
    insert into public.bookings (student_user_id, trip_id, pickup_stop_id, status, approved_at, missed_bus_request_id)
    values (request_row.student_user_id, trip_identifier, pickup_stop, 'approved', now(), request_row.id)
    returning * into booking_row;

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

create function public.close_missed_request(request_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  current_status public.missed_bus_status;
begin
  select status into strict current_status from public.missed_bus_requests
    where id = request_id and student_user_id = auth.uid() for update;
  if current_status = 'cancelled' then return true; end if;
  if current_status not in ('open','matching') or exists (
    select 1 from public.bookings where missed_bus_request_id = request_id
      and status in ('requested','waitlisted','approved','boarded')
  ) or exists (
    select 1 from public.alternative_recommendations r join public.approvals a on a.entity_id = r.id
    where r.missed_bus_request_id = request_id and a.entity_type = 'emergency_transport' and a.status = 'pending'
  ) then return false; end if;
  update public.missed_bus_requests set status = 'cancelled', updated_at = now() where id = request_id;
  return true;
end;
$$;
revoke all on function public.close_missed_request(uuid) from public, anon;
grant execute on function public.close_missed_request(uuid) to authenticated;

commit;
