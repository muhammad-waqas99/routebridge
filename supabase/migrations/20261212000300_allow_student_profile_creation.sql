grant select, insert, update on table public.users to authenticated;
grant select, insert, update on table public.students to authenticated;

alter table public.users enable row level security;
alter table public.students enable row level security;

drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile"
on public.users
for select
to authenticated
using (id = auth.uid());

drop policy if exists "Students can create own profile" on public.users;
create policy "Students can create own profile"
on public.users
for insert
to authenticated
with check (id = auth.uid() and role = 'student');

drop policy if exists "Students can update own profile" on public.users;
create policy "Students can update own profile"
on public.users
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = 'student');

drop policy if exists "Students can view own student record" on public.students;
create policy "Students can view own student record"
on public.students
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Students can create pending record" on public.students;
create policy "Students can create pending record"
on public.students
for insert
to authenticated
with check (user_id = auth.uid() and verification_status = 'pending');

drop policy if exists "Students can update own pending record" on public.students;
create policy "Students can update own pending record"
on public.students
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and verification_status = 'pending');
