grant select on public.approvals to authenticated;

drop policy if exists "Authorized users can view approvals" on public.approvals;
create policy "Authorized users can view approvals"
on public.approvals
for select
to authenticated
using (
  requested_by = auth.uid()
  or public.has_any_role(array['operator', 'super_admin']::public.user_role[])
  or (
    public.has_role('college_admin')
    and exists (
      select 1
      from public.users requester
      join public.users reviewer on reviewer.id = auth.uid()
      where requester.id = approvals.requested_by
        and requester.college_id = reviewer.college_id
    )
  )
);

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

  select b.status into final_status from public.bookings b where b.id = booking_row.id;
  select sc.available_seats into final_available_seats
  from public.seat_capacity sc
  where sc.trip_id = booking_row.trip_id;

  return query select final_status, final_available_seats;
end;
$$;

revoke all on function public.review_booking_request(uuid, text, text) from public;
grant execute on function public.review_booking_request(uuid, text, text) to authenticated;
