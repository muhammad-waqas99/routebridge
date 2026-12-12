begin;

alter table public.users
  add column if not exists college_id uuid references public.colleges(id);

alter table public.operators
  add column if not exists owner_user_id uuid references public.users(id);

update public.users
set college_id = '20000000-0000-0000-0000-000000000001'
where email in ('admin.northbridge@routebridge.demo', 'college.admin.demo2@routebridge.demo');

update public.users
set college_id = '20000000-0000-0000-0000-000000000002'
where email in ('admin.eastfield@routebridge.demo', 'partner.admin.demo2@routebridge.demo');

update public.users u
set college_id = s.college_id
from public.students s
where s.user_id = u.id
  and u.role = 'student';

update public.users
set college_id = '20000000-0000-0000-0000-000000000001'
where email = 'parent.demo2@routebridge.demo';

update public.operators
set owner_user_id = (
  select id from public.users where email = 'operator.one@routebridge.demo' limit 1
)
where name = 'CampusLink Transit';

update public.operators
set owner_user_id = (
  select id from public.users where email = 'operator.demo2@routebridge.demo' limit 1
)
where name = 'CampusLink Transit'
  and owner_user_id is null;

create table if not exists public.trip_progress (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  current_stop_id uuid references public.stops(id),
  progress_percent integer not null default 0,
  simulated_latitude double precision,
  simulated_longitude double precision,
  delay_minutes integer not null default 0,
  updated_by uuid references public.users(id),
  updated_at timestamptz not null default now(),
  constraint trip_progress_percent_check check (progress_percent between 0 and 100),
  constraint trip_progress_delay_check check (delay_minutes >= 0),
  constraint trip_progress_coordinates_check check (
    (simulated_latitude is null and simulated_longitude is null)
    or (simulated_latitude between -90 and 90 and simulated_longitude between -180 and 180)
  )
);

create index if not exists trip_progress_stop_idx on public.trip_progress(current_stop_id);

create or replace function public.has_any_role(required_roles public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid()
      and is_active = true
      and role = any(required_roles)
  );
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
  actor_college uuid;
begin
  select role, college_id into actor_role, actor_college from public.users where id = auth.uid() and is_active = true;
  if actor_role is null or actor_role not in ('college_admin', 'operator', 'super_admin') then
    raise exception 'Only college admins, operators and super admins can review booking requests';
  end if;
  return query
  select b.id, b.booking_code, u.full_name, s.student_number, t.id, r.name, pickup.name, t.departure_time, b.status, b.requested_at, capacity.available_seats
  from public.bookings b
  join public.students s on s.user_id = b.student_user_id
  join public.users u on u.id = b.student_user_id
  join public.trips t on t.id = b.trip_id
  join public.routes r on r.id = t.route_id
  join public.stops pickup on pickup.id = b.pickup_stop_id
  join public.seat_capacity capacity on capacity.trip_id = b.trip_id
  where b.status in ('requested', 'waitlisted')
    and (actor_role in ('operator', 'super_admin') or r.college_id = actor_college)
  order by b.requested_at;
end;
$$;

create or replace function public.write_audit_log(
  action_name text,
  entity_name text,
  entity_identifier uuid,
  metadata_value jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), action_name, entity_name, entity_identifier, coalesce(metadata_value, '{}'::jsonb));
$$;

create or replace function public.notify_user(
  recipient_id uuid,
  notification_kind text,
  notification_title text,
  notification_message text,
  notification_data jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (recipient_user_id, notification_type, title, message, data)
  values (recipient_id, notification_kind, notification_title, notification_message, coalesce(notification_data, '{}'::jsonb));
$$;

create or replace function public.notify_parent(student_id uuid, notification_kind text, notification_title text, notification_message text, notification_data jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (recipient_user_id, notification_type, title, message, data)
  select user_id, notification_kind, notification_title, notification_message, coalesce(notification_data, '{}'::jsonb)
  from public.parents
  where student_user_id = student_id;
$$;

create or replace function public.mark_notification_read(notification_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.notifications
  set read_at = coalesce(read_at, now())
  where id = notification_id and recipient_user_id = auth.uid();
  return found;
end;
$$;

create or replace function public.request_partnership(source_id uuid, partner_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  actor_college uuid;
  partnership_id uuid;
begin
  select role, college_id into actor_role, actor_college from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('college_admin', 'operator', 'super_admin') then
    raise exception 'Only an approved college admin or operator can request a partnership';
  end if;
  if actor_role <> 'super_admin' and actor_college is distinct from source_id then
    raise exception 'The source college is outside your account scope';
  end if;
  if source_id = partner_id then
    raise exception 'A college cannot partner with itself';
  end if;

  insert into public.college_partnerships (source_college_id, partner_college_id, status, requested_by)
  values (source_id, partner_id, 'requested', auth.uid())
  on conflict (source_college_id, partner_college_id) do update
  set status = 'requested', requested_by = auth.uid(), approved_by = null, approved_at = null, expires_at = null
  returning id into partnership_id;

  perform public.write_audit_log('partnership_requested', 'college_partnership', partnership_id, jsonb_build_object('sourceCollegeId', source_id, 'partnerCollegeId', partner_id));
  return partnership_id;
end;
$$;

create or replace function public.decide_partnership(partnership_id uuid, decision text)
returns public.partnership_status
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  actor_college uuid;
  partnership_row public.college_partnerships%rowtype;
  next_status public.partnership_status;
begin
  select role, college_id into actor_role, actor_college from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('partner_admin', 'college_admin', 'operator', 'super_admin') then
    raise exception 'You cannot decide partnership requests';
  end if;
  select * into partnership_row from public.college_partnerships where id = partnership_id for update;
  if not found then raise exception 'Partnership was not found'; end if;
  if actor_role = 'partner_admin' and actor_college is distinct from partnership_row.partner_college_id then
    raise exception 'This partnership is outside your college scope';
  end if;
  if actor_role = 'college_admin' and actor_college is distinct from partnership_row.source_college_id then
    raise exception 'This partnership is outside your college scope';
  end if;
  if decision not in ('approve', 'reject', 'suspend', 'expire') then raise exception 'Invalid partnership decision'; end if;

  next_status := case decision when 'approve' then 'active' when 'reject' then 'rejected' when 'suspend' then 'suspended' else 'expired' end;
  update public.college_partnerships
  set status = next_status, approved_by = auth.uid(), approved_at = case when next_status = 'active' then now() else approved_at end
  where id = partnership_id;

  if partnership_row.requested_by is not null then
    perform public.notify_user(partnership_row.requested_by, 'partnership_' || decision, 'Partnership ' || next_status::text, 'The RouteBridge college partnership status is now ' || next_status::text || '.', jsonb_build_object('partnershipId', partnership_id));
  end if;
  perform public.write_audit_log('partnership_' || decision, 'college_partnership', partnership_id, jsonb_build_object('status', next_status));
  return next_status;
end;
$$;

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
  request_student uuid;
  next_status public.approval_status;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('college_admin', 'operator', 'super_admin') then raise exception 'Only an approved admin can review emergency transport'; end if;
  select * into approval_row from public.approvals where id = approval_id and entity_type = 'emergency_transport' for update;
  if not found or approval_row.status <> 'pending' then raise exception 'This emergency request is no longer pending'; end if;
  if decision not in ('approve', 'reject') then raise exception 'Invalid emergency transport decision'; end if;
  next_status := case when decision = 'approve' then 'approved'::public.approval_status else 'rejected'::public.approval_status end;
  select * into recommendation_row from public.alternative_recommendations where id = approval_row.entity_id for update;
  select m.student_user_id into request_student from public.missed_bus_requests m where m.id = recommendation_row.missed_bus_request_id;
  update public.approvals set reviewer_id = auth.uid(), status = next_status, notes = decision_notes, decided_at = now() where id = approval_id;
  update public.alternative_recommendations set status = case when next_status = 'approved' then 'selected' else 'unavailable' end where id = recommendation_row.id;
  perform public.notify_user(request_student, 'emergency_transport_' || decision, 'Emergency transport ' || decision, 'Your emergency transport request was ' || decision || '.', jsonb_build_object('approvalId', approval_id));
  perform public.notify_parent(request_student, 'emergency_transport_' || decision, 'Emergency transport update', 'The linked student emergency transport request was ' || decision || '.', jsonb_build_object('approvalId', approval_id));
  perform public.write_audit_log('emergency_transport_' || decision, 'approval', approval_id, jsonb_build_object('recommendationId', recommendation_row.id));
  return next_status;
end;
$$;

create or replace function public.report_incident(
  trip_identifier uuid,
  booking_identifier uuid,
  incident_kind text,
  incident_severity text,
  incident_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  incident_id uuid;
  student_id uuid;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('driver', 'operator', 'college_admin', 'super_admin') then raise exception 'You cannot report incidents'; end if;
  if incident_kind is null or trim(incident_kind) = '' or incident_description is null or trim(incident_description) = '' then raise exception 'Incident type and description are required'; end if;
  if actor_role = 'driver' and not exists (select 1 from public.trips where id = trip_identifier and driver_user_id = auth.uid()) then raise exception 'This trip is not assigned to you'; end if;
  insert into public.incidents (reported_by_user_id, trip_id, booking_id, incident_type, severity, description)
  values (auth.uid(), trip_identifier, booking_identifier, trim(incident_kind), trim(incident_severity), trim(incident_description))
  returning id into incident_id;
  if booking_identifier is not null then select student_user_id into student_id from public.bookings where id = booking_identifier; end if;
  if student_id is not null then
    perform public.notify_user(student_id, 'incident_reported', 'Transport incident reported', 'An incident was reported for your RouteBridge trip.', jsonb_build_object('incidentId', incident_id));
    perform public.notify_parent(student_id, 'incident_reported', 'Transport incident reported', 'An incident was reported for the linked student trip.', jsonb_build_object('incidentId', incident_id));
  end if;
  perform public.write_audit_log('incident_reported', 'incident', incident_id, jsonb_build_object('severity', incident_severity));
  return incident_id;
end;
$$;

create or replace function public.update_incident_status(incident_identifier uuid, next_incident_status public.incident_status, action_notes text default null)
returns public.incident_status
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  incident_row public.incidents%rowtype;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('college_admin', 'operator', 'super_admin') then raise exception 'You cannot update incidents'; end if;
  select * into incident_row from public.incidents where id = incident_identifier for update;
  if not found then raise exception 'Incident was not found'; end if;
  update public.incidents set status = next_incident_status, resolved_by = case when next_incident_status in ('resolved', 'closed') then auth.uid() else resolved_by end, resolved_at = case when next_incident_status in ('resolved', 'closed') then now() else resolved_at end, description = case when action_notes is null or trim(action_notes) = '' then description else description || E'\nAction: ' || trim(action_notes) end where id = incident_identifier;
  perform public.notify_user(incident_row.reported_by_user_id, 'incident_' || next_incident_status::text, 'Incident ' || next_incident_status::text, 'A reported incident is now ' || next_incident_status::text || '.', jsonb_build_object('incidentId', incident_identifier));
  perform public.write_audit_log('incident_' || next_incident_status::text, 'incident', incident_identifier, jsonb_build_object('notes', action_notes));
  return next_incident_status;
end;
$$;

create or replace function public.update_trip_progress(
  trip_identifier uuid,
  stop_identifier uuid,
  progress_value integer,
  latitude_value double precision,
  longitude_value double precision,
  delay_value integer
)
returns public.trip_progress
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  progress_row public.trip_progress;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('driver', 'operator', 'super_admin') then raise exception 'You cannot update trip progress'; end if;
  if actor_role = 'driver' and not exists (select 1 from public.trips where id = trip_identifier and driver_user_id = auth.uid()) then raise exception 'This trip is not assigned to you'; end if;
  if stop_identifier is not null and not exists (select 1 from public.stops s join public.trips t on t.route_id = s.route_id where s.id = stop_identifier and t.id = trip_identifier) then raise exception 'The selected stop does not belong to this trip'; end if;
  insert into public.trip_progress (trip_id, current_stop_id, progress_percent, simulated_latitude, simulated_longitude, delay_minutes, updated_by)
  values (trip_identifier, stop_identifier, progress_value, latitude_value, longitude_value, delay_value, auth.uid())
  on conflict (trip_id) do update set current_stop_id = excluded.current_stop_id, progress_percent = excluded.progress_percent, simulated_latitude = excluded.simulated_latitude, simulated_longitude = excluded.simulated_longitude, delay_minutes = excluded.delay_minutes, updated_by = excluded.updated_by, updated_at = now()
  returning * into progress_row;
  perform public.write_audit_log('trip_progress_updated', 'trip', trip_identifier, jsonb_build_object('progressPercent', progress_value, 'delayMinutes', delay_value));
  return progress_row;
end;
$$;

create or replace function public.get_routebridge_analytics()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.user_role;
  result jsonb;
begin
  select role into actor_role from public.users where id = auth.uid() and is_active = true;
  if actor_role not in ('operator', 'college_admin', 'partner_admin', 'super_admin') then raise exception 'You cannot view analytics'; end if;
  select jsonb_build_object(
    'bookingVolume', (select count(*) from public.bookings),
    'approvalRate', coalesce((select round(100.0 * count(*) filter (where status = 'approved') / nullif(count(*) filter (where status in ('approved', 'rejected')), 0), 1) from public.bookings), 0),
    'missedBusRequests', (select count(*) from public.missed_bus_requests),
    'recommendationUsage', (select count(*) from public.alternative_recommendations where status = 'selected'),
    'seatUtilization', coalesce((select round(100.0 * sum(reserved_seats) / nullif(sum(total_seats), 0), 1) from public.seat_capacity), 0),
    'routeUsage', (select count(distinct trip_id) from public.bookings),
    'incidentCount', (select count(*) from public.incidents),
    'partnerRouteUsage', (select count(*) from public.bookings b join public.trips t on t.id = b.trip_id join public.routes r on r.id = t.route_id where exists (select 1 from public.college_partnerships p where p.partner_college_id = r.college_id and p.status = 'active'))
  ) into result;
  return result;
end;
$$;

create or replace function public.booking_side_effects()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  trip_route public.routes%rowtype;
  booking_student uuid;
begin
  select r.* into trip_route from public.trips t join public.routes r on r.id = t.route_id where t.id = coalesce(new.trip_id, old.trip_id);
  booking_student := coalesce(new.student_user_id, old.student_user_id);
  if tg_op = 'INSERT' then
    insert into public.notifications (recipient_user_id, notification_type, title, message, data)
    select u.id, 'booking_requested', 'New booking request', 'A student requested a seat on ' || trip_route.name || '.', jsonb_build_object('bookingId', new.id)
    from public.users u
    where (u.role = 'college_admin' and u.college_id = trip_route.college_id) or (u.role = 'operator' and u.id = (select owner_user_id from public.operators where id = trip_route.operator_id));
    perform public.write_audit_log('booking_requested', 'booking', new.id, jsonb_build_object('tripId', new.trip_id, 'status', new.status));
  elsif old.status is distinct from new.status then
    perform public.notify_user(booking_student, 'booking_' || new.status::text, 'Booking ' || new.status::text, 'Your RouteBridge booking ' || new.booking_code || ' is now ' || new.status::text || '.', jsonb_build_object('bookingId', new.id));
    perform public.notify_parent(booking_student, 'booking_' || new.status::text, 'Linked booking update', 'The linked student booking is now ' || new.status::text || '.', jsonb_build_object('bookingId', new.id));
    perform public.write_audit_log('booking_' || new.status::text, 'booking', new.id, jsonb_build_object('previousStatus', old.status, 'status', new.status));
  end if;
  return coalesce(new, old);
end;
$$;

create or replace function public.trip_side_effects()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_row record;
begin
  if old.status is distinct from new.status then
    for booking_row in select student_user_id from public.bookings where trip_id = new.id loop
      perform public.notify_user(booking_row.student_user_id, 'trip_' || new.status::text, 'Trip status update', 'Your RouteBridge trip is now ' || new.status::text || '.', jsonb_build_object('tripId', new.id));
      perform public.notify_parent(booking_row.student_user_id, 'trip_' || new.status::text, 'Linked trip status update', 'The linked student trip is now ' || new.status::text || '.', jsonb_build_object('tripId', new.id));
    end loop;
    perform public.write_audit_log('trip_' || new.status::text, 'trip', new.id, jsonb_build_object('previousStatus', old.status, 'status', new.status));
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_side_effects on public.bookings;
create trigger bookings_side_effects after insert or update on public.bookings for each row execute function public.booking_side_effects();
drop trigger if exists trips_side_effects on public.trips;
create trigger trips_side_effects after update on public.trips for each row execute function public.trip_side_effects();

grant execute on function public.has_any_role(public.user_role[]) to authenticated;
grant execute on function public.write_audit_log(text, text, uuid, jsonb) to authenticated;
grant execute on function public.notify_user(uuid, text, text, text, jsonb) to authenticated;
grant execute on function public.notify_parent(uuid, text, text, text, jsonb) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.request_partnership(uuid, uuid) to authenticated;
grant execute on function public.decide_partnership(uuid, text) to authenticated;
grant execute on function public.review_emergency_transport(uuid, text, text) to authenticated;
grant execute on function public.report_incident(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.update_incident_status(uuid, public.incident_status, text) to authenticated;
grant execute on function public.update_trip_progress(uuid, uuid, integer, double precision, double precision, integer) to authenticated;
grant execute on function public.get_routebridge_analytics() to authenticated;

grant select, insert, update on public.trip_progress to authenticated;
grant select, insert, update on public.notifications to authenticated;
grant select, insert, update on public.incidents to authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert, update on public.college_partnerships to authenticated;
grant select, insert, update on public.vehicles, public.drivers, public.routes, public.stops, public.trips, public.seat_capacity, public.public_transport_routes, public.public_transport_stops, public.approvals to authenticated;

alter table public.trip_progress enable row level security;
alter table public.notifications enable row level security;
alter table public.incidents enable row level security;
alter table public.audit_logs enable row level security;
alter table public.college_partnerships enable row level security;
alter table public.operators enable row level security;
alter table public.vehicles enable row level security;
alter table public.drivers enable row level security;
alter table public.routes enable row level security;
alter table public.stops enable row level security;
alter table public.trips enable row level security;
alter table public.seat_capacity enable row level security;
alter table public.approvals enable row level security;
alter table public.public_transport_routes enable row level security;
alter table public.public_transport_stops enable row level security;

drop policy if exists "Users can view scoped operational users" on public.users;
create policy "Users can view scoped operational users" on public.users for select to authenticated using (
  id = auth.uid() or public.has_any_role(array['operator','college_admin','partner_admin','super_admin']::public.user_role[]) or exists (select 1 from public.parents p where p.user_id = auth.uid() and p.student_user_id = users.id)
);

drop policy if exists "Parents can view linked student" on public.students;
create policy "Parents can view linked student" on public.students for select to authenticated using (
  exists (select 1 from public.parents p where p.user_id = auth.uid() and p.student_user_id = students.user_id)
);

drop policy if exists "Parents can view linked bookings" on public.bookings;
create policy "Parents can view linked bookings" on public.bookings for select to authenticated using (
  exists (select 1 from public.parents p where p.user_id = auth.uid() and p.student_user_id = bookings.student_user_id)
);

drop policy if exists "Parents can view linked missed requests" on public.missed_bus_requests;
create policy "Parents can view linked missed requests" on public.missed_bus_requests for select to authenticated using (
  exists (select 1 from public.parents p where p.user_id = auth.uid() and p.student_user_id = missed_bus_requests.student_user_id)
);

drop policy if exists "Parents can view linked trips" on public.trips;
create policy "Parents can view linked trips" on public.trips for select to authenticated using (
  exists (select 1 from public.bookings b join public.parents p on p.student_user_id = b.student_user_id where p.user_id = auth.uid() and b.trip_id = trips.id)
);

drop policy if exists "Operators can view own operator" on public.operators;
create policy "Operators can view own operator" on public.operators for select to authenticated using (
  owner_user_id = auth.uid() or public.has_any_role(array['super_admin','college_admin']::public.user_role[])
);
drop policy if exists "Operators can manage own operator" on public.operators;
create policy "Operators can manage own operator" on public.operators for update to authenticated using (owner_user_id = auth.uid() or public.has_role('super_admin')) with check (owner_user_id = auth.uid() or public.has_role('super_admin'));

drop policy if exists "Operations can view vehicles" on public.vehicles;
create policy "Operations can view vehicles" on public.vehicles for select to authenticated using (
  public.has_any_role(array['operator','driver','college_admin','super_admin']::public.user_role[])
  and (public.has_role('super_admin') or public.has_role('college_admin') or exists (select 1 from public.operators o where o.id = vehicles.operator_id and (o.owner_user_id = auth.uid() or exists (select 1 from public.drivers d where d.user_id = auth.uid() and d.operator_id = o.id))))
);
drop policy if exists "Operators can manage vehicles" on public.vehicles;
create policy "Operators can manage vehicles" on public.vehicles for all to authenticated using (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = vehicles.operator_id and o.owner_user_id = auth.uid())
) with check (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = vehicles.operator_id and o.owner_user_id = auth.uid())
);

drop policy if exists "Operations can view drivers" on public.drivers;
create policy "Operations can view drivers" on public.drivers for select to authenticated using (
  user_id = auth.uid() or public.has_any_role(array['operator','college_admin','super_admin']::public.user_role[])
);
drop policy if exists "Operators can manage drivers" on public.drivers;
create policy "Operators can manage drivers" on public.drivers for all to authenticated using (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = drivers.operator_id and o.owner_user_id = auth.uid())
) with check (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = drivers.operator_id and o.owner_user_id = auth.uid())
);

drop policy if exists "Operations can view routes" on public.routes;
create policy "Operations can view routes" on public.routes for select to authenticated using (
  public.has_role('super_admin') or public.has_role('college_admin') or public.has_role('partner_admin') or exists (select 1 from public.operators o where o.id = routes.operator_id and o.owner_user_id = auth.uid())
);
drop policy if exists "Operators can manage routes" on public.routes;
create policy "Operators can manage routes" on public.routes for all to authenticated using (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = routes.operator_id and o.owner_user_id = auth.uid())
) with check (
  public.has_role('super_admin') or exists (select 1 from public.operators o where o.id = routes.operator_id and o.owner_user_id = auth.uid())
);

drop policy if exists "Operations can view stops" on public.stops;
create policy "Operations can view stops" on public.stops for select to authenticated using (
  public.has_role('super_admin') or public.has_role('college_admin') or public.has_role('partner_admin') or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = stops.route_id and o.owner_user_id = auth.uid()) or exists (select 1 from public.trips t where t.route_id = stops.route_id and t.driver_user_id = auth.uid())
);
drop policy if exists "Operators can manage stops" on public.stops;
create policy "Operators can manage stops" on public.stops for all to authenticated using (
  public.has_role('super_admin') or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = stops.route_id and o.owner_user_id = auth.uid())
) with check (
  public.has_role('super_admin') or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = stops.route_id and o.owner_user_id = auth.uid())
);

drop policy if exists "Operations can view trips" on public.trips;
create policy "Operations can view trips" on public.trips for select to authenticated using (
  driver_user_id = auth.uid() or public.has_any_role(array['operator','college_admin','partner_admin','super_admin']::public.user_role[]) or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = trips.route_id and o.owner_user_id = auth.uid())
);
drop policy if exists "Operators can manage trips" on public.trips;
create policy "Operators can manage trips" on public.trips for all to authenticated using (
  public.has_role('super_admin') or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = trips.route_id and o.owner_user_id = auth.uid())
) with check (
  public.has_role('super_admin') or exists (select 1 from public.routes r join public.operators o on o.id = r.operator_id where r.id = trips.route_id and o.owner_user_id = auth.uid())
);

drop policy if exists "Operations can view capacity" on public.seat_capacity;
create policy "Operations can view capacity" on public.seat_capacity for select to authenticated using (
  public.has_any_role(array['operator','college_admin','partner_admin','super_admin']::public.user_role[]) or exists (select 1 from public.trips t where t.id = seat_capacity.trip_id and t.driver_user_id = auth.uid())
);

drop policy if exists "Partnership participants can view records" on public.college_partnerships;
create policy "Partnership participants can view records" on public.college_partnerships for select to authenticated using (
  public.has_role('super_admin') or public.has_role('operator') or (public.has_role('college_admin') and source_college_id = (select college_id from public.users where id = auth.uid())) or (public.has_role('partner_admin') and partner_college_id = (select college_id from public.users where id = auth.uid())) or (status = 'active' and source_college_id = (select college_id from public.students where user_id = auth.uid()))
);
drop policy if exists "College admins can request partnerships" on public.college_partnerships;
create policy "College admins can request partnerships" on public.college_partnerships for insert to authenticated with check (
  public.has_role('super_admin') or (public.has_role('college_admin') and source_college_id = (select college_id from public.users where id = auth.uid()))
);
drop policy if exists "Admins can update partnerships" on public.college_partnerships;
create policy "Admins can update partnerships" on public.college_partnerships for update to authenticated using (
  public.has_any_role(array['partner_admin','college_admin','operator','super_admin']::public.user_role[])
) with check (public.has_any_role(array['partner_admin','college_admin','operator','super_admin']::public.user_role[]));

drop policy if exists "Public transport admins can view routes" on public.public_transport_routes;
create policy "Public transport admins can view routes" on public.public_transport_routes for select to authenticated using (status = 'active' or public.has_role('public_transport_admin') or public.has_role('super_admin'));
drop policy if exists "Public transport admins can manage routes" on public.public_transport_routes;
create policy "Public transport admins can manage routes" on public.public_transport_routes for all to authenticated using (public.has_role('public_transport_admin') or public.has_role('super_admin')) with check (public.has_role('public_transport_admin') or public.has_role('super_admin'));
drop policy if exists "Public transport admins can view stops" on public.public_transport_stops;
create policy "Public transport admins can view stops" on public.public_transport_stops for select to authenticated using (exists (select 1 from public.public_transport_routes r where r.id = public_transport_stops.route_id and (r.status = 'active' or public.has_role('public_transport_admin') or public.has_role('super_admin'))));
drop policy if exists "Public transport admins can manage stops" on public.public_transport_stops;
create policy "Public transport admins can manage stops" on public.public_transport_stops for all to authenticated using (public.has_role('public_transport_admin') or public.has_role('super_admin')) with check (public.has_role('public_transport_admin') or public.has_role('super_admin'));

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications" on public.notifications for select to authenticated using (recipient_user_id = auth.uid());
drop policy if exists "Users can mark own notifications" on public.notifications;
create policy "Users can mark own notifications" on public.notifications for update to authenticated using (recipient_user_id = auth.uid()) with check (recipient_user_id = auth.uid());

drop policy if exists "Scoped users can view incidents" on public.incidents;
create policy "Scoped users can view incidents" on public.incidents for select to authenticated using (
  reported_by_user_id = auth.uid() or public.has_any_role(array['operator','college_admin','partner_admin','super_admin']::public.user_role[])
);
drop policy if exists "Authorized users can insert incidents" on public.incidents;
create policy "Authorized users can insert incidents" on public.incidents for insert to authenticated with check (reported_by_user_id = auth.uid() and public.has_any_role(array['driver','operator','college_admin','super_admin']::public.user_role[]));
drop policy if exists "Authorized users can update incidents" on public.incidents;
create policy "Authorized users can update incidents" on public.incidents for update to authenticated using (public.has_any_role(array['operator','college_admin','super_admin']::public.user_role[])) with check (public.has_any_role(array['operator','college_admin','super_admin']::public.user_role[]));

drop policy if exists "Super admins can view audit logs" on public.audit_logs;
create policy "Super admins can view audit logs" on public.audit_logs for select to authenticated using (public.has_role('super_admin'));

drop policy if exists "Authorized users can view progress" on public.trip_progress;
create policy "Authorized users can view progress" on public.trip_progress for select to authenticated using (
  public.has_any_role(array['student','parent_guardian','driver','operator','college_admin','partner_admin','super_admin']::public.user_role[])
);
drop policy if exists "Authorized users can update progress" on public.trip_progress;
create policy "Authorized users can update progress" on public.trip_progress for all to authenticated using (updated_by = auth.uid() or public.has_any_role(array['driver','operator','super_admin']::public.user_role[])) with check (updated_by = auth.uid() or public.has_any_role(array['driver','operator','super_admin']::public.user_role[]));

commit;
