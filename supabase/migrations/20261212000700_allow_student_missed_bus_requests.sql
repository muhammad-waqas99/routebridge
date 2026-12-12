grant select, insert on table public.missed_bus_requests to authenticated;
grant select on table public.bookings to authenticated;

alter table public.missed_bus_requests enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Students can view own missed bus requests" on public.missed_bus_requests;
create policy "Students can view own missed bus requests"
on public.missed_bus_requests
for select
to authenticated
using (student_user_id = auth.uid());

drop policy if exists "Students can create own missed bus requests" on public.missed_bus_requests;
create policy "Students can create own missed bus requests"
on public.missed_bus_requests
for insert
to authenticated
with check (
  student_user_id = auth.uid()
  and status = 'open'
);

drop policy if exists "Students can view own bookings" on public.bookings;
create policy "Students can view own bookings"
on public.bookings
for select
to authenticated
using (student_user_id = auth.uid());

create unique index if not exists missed_bus_requests_one_active_per_student_idx
on public.missed_bus_requests (student_user_id)
where status in ('open', 'matching');
