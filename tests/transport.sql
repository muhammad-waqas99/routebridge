begin;

create or replace function public.service_now() returns timestamp
language sql stable as $$ select (now() at time zone 'Asia/Karachi')::date + time '07:26' $$;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';

do $$
begin
  if not exists (
    select 1 from public.routes r join public.trips t on t.route_id = r.id
    join public.stops s on s.route_id = r.id join public.seat_capacity c on c.trip_id = t.id
    join public.operators o on o.id = r.operator_id where r.is_emergency
  ) then raise exception 'Student route lookup failed'; end if;
  if not exists (
    select 1 from public.trips t join public.routes r on r.id = t.route_id
    join public.stops s on s.route_id = r.id
    where t.id = '60000000-0000-0000-0000-000000000004'
  ) then raise exception 'Partner pickup lookup failed'; end if;
end;
$$;

insert into public.missed_bus_requests (id,student_user_id,original_trip_id,pickup_stop_id)
values ('90000000-0000-0000-0000-000000000011',auth.uid(),'60000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000001');

insert into public.alternative_recommendations (id,missed_bus_request_id,recommendation_type,trip_id,rank,reason)
select '91000000-0000-0000-0000-000000000011','90000000-0000-0000-0000-000000000011',recommendation_type,trip_id,1,'Emergency pickup'
from public.get_verified_candidate_trips('60000000-0000-0000-0000-000000000001')
where recommendation_type = 'emergency_transport';

update public.missed_bus_requests set status = 'matching' where id = '90000000-0000-0000-0000-000000000011';
select * from public.request_booking('91000000-0000-0000-0000-000000000011');
do $$
begin
  if public.close_missed_request('90000000-0000-0000-0000-000000000011')
  then raise exception 'Closed pending emergency'; end if;
end;
$$;

set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000004';
do $$
declare
  pending_id uuid;
begin
  select id into strict pending_id from public.approvals where entity_id = '91000000-0000-0000-0000-000000000011';
  perform public.review_emergency_transport(pending_id,'approve');
  begin
    perform public.review_emergency_transport(pending_id,'approve');
    raise exception 'Duplicate approval allowed';
  exception when raise_exception then
    if sqlerrm <> 'This emergency request is no longer pending' then raise; end if;
  end;
end;
$$;

reset role;
do $$
begin
  if not exists (
    select 1 from public.missed_bus_requests m join public.bookings b on b.id = m.resolved_booking_id
    join public.seat_capacity c on c.trip_id = b.trip_id
    where m.id = '90000000-0000-0000-0000-000000000011' and m.status = 'resolved'
      and b.trip_id <> m.original_trip_id and b.pickup_stop_id = '56000000-0000-0000-0000-000000000001'
      and c.reserved_seats = 1 and c.available_seats = c.total_seats - 1
  ) then raise exception 'Emergency pickup, resolution or capacity incorrect'; end if;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
do $$
begin
  begin
    perform public.request_direct_booking('60000000-0000-0000-0000-000000000003','53000000-0000-0000-0000-000000000001');
    raise exception 'Expired departure accepted';
  exception when raise_exception then
    if sqlerrm <> 'The selected trip is not active' then raise; end if;
  end;
end;
$$;

reset role;
update public.trips set departure_time = '07:45' where id = '60000000-0000-0000-0000-000000000003';
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
insert into public.missed_bus_requests (id,student_user_id,original_trip_id,pickup_stop_id)
values ('90000000-0000-0000-0000-000000000012',auth.uid(),'60000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000001');
insert into public.alternative_recommendations (id,missed_bus_request_id,recommendation_type,trip_id,rank,reason)
values ('91000000-0000-0000-0000-000000000012','90000000-0000-0000-0000-000000000012','same_college','60000000-0000-0000-0000-000000000003',1,'Regular pickup');
select * from public.request_booking('91000000-0000-0000-0000-000000000012','53000000-0000-0000-0000-000000000001');
select * from public.request_direct_booking('60000000-0000-0000-0000-000000000004','54000000-0000-0000-0000-000000000001');

reset role;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000004';
do $$
declare
  target uuid;
begin
  select id into strict target from public.bookings where missed_bus_request_id = '90000000-0000-0000-0000-000000000012';
  perform public.review_booking_request(target, 'approved');
  if not exists (select 1 from public.missed_bus_requests where resolved_booking_id = target and status = 'resolved')
  then raise exception 'Standard request did not resolve'; end if;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
insert into public.missed_bus_requests (id,student_user_id,original_trip_id,pickup_stop_id)
values ('90000000-0000-0000-0000-000000000013',auth.uid(),'60000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000001');
do $$
begin
  if not public.close_missed_request('90000000-0000-0000-0000-000000000013')
  then raise exception 'Could not close open report'; end if;
end;
$$;

rollback;
