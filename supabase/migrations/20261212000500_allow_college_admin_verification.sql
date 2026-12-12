create or replace function public.has_role(required_role public.user_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users
    where id = auth.uid()
      and role = required_role
      and is_active = true
  );
$$;

revoke all on function public.has_role(public.user_role) from public;
grant execute on function public.has_role(public.user_role) to authenticated;

grant select, update (verification_status) on table public.students to authenticated;

drop policy if exists "College admins can view student profiles" on public.users;
create policy "College admins can view student profiles"
on public.users
for select
to authenticated
using (id = auth.uid() or public.has_role('college_admin'));

drop policy if exists "College admins can review student verification" on public.students;
create policy "College admins can review student verification"
on public.students
for select
to authenticated
using (user_id = auth.uid() or public.has_role('college_admin'));

drop policy if exists "College admins can update student verification" on public.students;
create policy "College admins can update student verification"
on public.students
for update
to authenticated
using (public.has_role('college_admin'))
with check (
  public.has_role('college_admin')
  and verification_status in ('pending', 'verified', 'rejected')
);
