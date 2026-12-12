begin;

alter table public.college_partnerships
  add column if not exists allowed_route_ids jsonb not null default '[]'::jsonb,
  add column if not exists allowed_stop_ids jsonb not null default '[]'::jsonb,
  add column if not exists allowed_timings jsonb not null default '[]'::jsonb,
  add column if not exists fare_policy jsonb not null default '{}'::jsonb;

alter table public.public_transport_routes
  add column if not exists crowd_level text not null default 'unknown',
  add column if not exists safety_notes text,
  add column if not exists transfer_count integer not null default 0,
  add column if not exists average_wait_minutes integer not null default 0;

alter table public.public_transport_stops
  add column if not exists estimated_arrival_time time,
  add column if not exists walking_distance_minutes integer;

update public.college_partnerships p
set allowed_route_ids = coalesce(
  (
    select jsonb_agg(r.id::text order by r.name)
    from public.routes r
    where r.college_id = p.partner_college_id
      and r.status = 'active'
  ),
  '[]'::jsonb
)
where p.status = 'active'
  and p.allowed_route_ids = '[]'::jsonb;

create or replace function public.get_verified_candidate_trips(excluded_trip_id uuid)
returns table (
  trip_id uuid,
  recommendation_type public.recommendation_type,
  route_name text,
  origin_name text,
  destination_name text,
  departure_time time,
  trip_status public.trip_status,
  available_seats integer,
  total_seats integer
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    case when r.college_id = s.college_id then 'same_college'::public.recommendation_type else 'partner_college'::public.recommendation_type end,
    r.name,
    r.origin_name,
    r.destination_name,
    t.departure_time,
    t.status,
    capacity.available_seats,
    capacity.total_seats
  from public.students s
  join public.trips t on t.id <> excluded_trip_id and t.service_date = current_date
  join public.routes r on r.id = t.route_id and r.status = 'active'
  join public.operators o on o.id = r.operator_id and o.verification_status = 'verified'
  join public.vehicles v on v.id = t.vehicle_id and v.operator_id = r.operator_id and v.status = 'active'
  join public.drivers d on d.user_id = t.driver_user_id and d.operator_id = r.operator_id and d.verification_status = 'verified'
  join public.seat_capacity capacity on capacity.trip_id = t.id and capacity.available_seats > 0
  where s.user_id = auth.uid()
    and s.verification_status = 'verified'
    and t.status in ('scheduled', 'boarding', 'in_progress')
    and (
      r.college_id = s.college_id
      or exists (
        select 1
        from public.college_partnerships p
        where p.source_college_id = s.college_id
          and p.partner_college_id = r.college_id
          and p.status = 'active'
          and (p.expires_at is null or p.expires_at > now())
          and (p.allowed_route_ids = '[]'::jsonb or p.allowed_route_ids @> to_jsonb(r.id::text))
      )
    )
  order by (r.college_id = s.college_id) desc, t.departure_time
  limit 6;
$$;

revoke all on function public.get_verified_candidate_trips(uuid) from public;
grant execute on function public.get_verified_candidate_trips(uuid) to authenticated;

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
  student_college_id uuid;
  route_college_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication is required';
  end if;

  select s.college_id
  into student_college_id
  from public.students s
  where s.user_id = actor_id
    and s.verification_status = 'verified';

  if student_college_id is null then
    raise exception 'Only verified students can request transport';
  end if;

  select ar.*
  into recommendation_row
  from public.alternative_recommendations ar
  join public.missed_bus_requests m on m.id = ar.missed_bus_request_id
  where ar.id = p_recommendation_id
    and m.student_user_id = actor_id
    and m.status in ('open', 'matching');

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
    if exists (
      select 1
      from public.approvals a
      where a.entity_type = 'emergency_transport'
        and a.entity_id = recommendation_row.id
        and a.status = 'pending'
    ) then
      raise exception 'Emergency transport approval is already pending';
    end if;

    insert into public.approvals (requested_by, entity_type, entity_id, status, notes)
    values (actor_id, 'emergency_transport', recommendation_row.id, 'pending', 'Student requested admin approval for emergency transport.')
    returning * into approval_row;

    update public.alternative_recommendations
    set status = 'selected'
    where id = recommendation_row.id;

    return query select 'approval'::text, null::uuid, null::text, null::public.booking_status, approval_row.id;
    return;
  end if;

  if recommendation_row.trip_id is null then
    raise exception 'The selected shuttle recommendation has no trip';
  end if;

  select t.*
  into trip_row
  from public.trips t
  join public.routes r on r.id = t.route_id
  join public.operators o on o.id = r.operator_id
  join public.vehicles v on v.id = t.vehicle_id and v.operator_id = r.operator_id
  join public.drivers d on d.user_id = t.driver_user_id and d.operator_id = r.operator_id
  where t.id = recommendation_row.trip_id
    and t.status in ('scheduled', 'boarding', 'in_progress')
    and r.status = 'active'
    and o.verification_status = 'verified'
    and v.status = 'active'
    and d.verification_status = 'verified';

  if not found then
    raise exception 'The selected trip is no longer verified and active';
  end if;

  select r.college_id into route_college_id
  from public.routes r
  where r.id = trip_row.route_id;

  if recommendation_row.recommendation_type = 'same_college'
     and route_college_id is distinct from student_college_id then
    raise exception 'This route is not assigned to the student college';
  end if;

  if recommendation_row.recommendation_type = 'partner_college'
     and not exists (
       select 1
       from public.college_partnerships p
       where p.source_college_id = student_college_id
         and p.partner_college_id = route_college_id
         and p.status = 'active'
         and (p.expires_at is null or p.expires_at > now())
         and (
           p.allowed_route_ids = '[]'::jsonb
           or p.allowed_route_ids @> to_jsonb(trip_row.route_id::text)
         )
     ) then
    raise exception 'This partner route is outside the active partnership scope';
  end if;

  if p_pickup_stop_id is null then
    raise exception 'Select a pickup stop';
  end if;

  if not exists (
    select 1 from public.stops s
    where s.id = p_pickup_stop_id and s.route_id = trip_row.route_id
  ) then
    raise exception 'The selected pickup stop does not belong to this trip';
  end if;

  if exists (
    select 1 from public.bookings b
    where b.student_user_id = actor_id
      and b.trip_id = recommendation_row.trip_id
      and b.status in ('requested', 'approved', 'boarded', 'waitlisted')
  ) then
    raise exception 'You already have an active booking request for this trip';
  end if;

  select * into seat_row
  from public.seat_capacity
  where trip_id = recommendation_row.trip_id
  for update;

  if not found then
    raise exception 'Seat capacity is not available for this trip';
  end if;

  next_status := case when seat_row.available_seats > 0 then 'requested'::public.booking_status else 'waitlisted'::public.booking_status end;

  insert into public.bookings (student_user_id, trip_id, pickup_stop_id, status)
  values (actor_id, recommendation_row.trip_id, p_pickup_stop_id, next_status)
  returning * into booking_row;

  update public.alternative_recommendations
  set status = 'selected'
  where id = recommendation_row.id;

  return query select 'booking'::text, booking_row.id, booking_row.booking_code, booking_row.status, null::uuid;
end;
$$;

revoke all on function public.request_booking(uuid, uuid) from public;
grant execute on function public.request_booking(uuid, uuid) to authenticated;

commit;
