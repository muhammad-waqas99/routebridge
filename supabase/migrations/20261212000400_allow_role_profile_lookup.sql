grant select on table public.parents to authenticated;
grant select on table public.drivers to authenticated;

alter table public.parents enable row level security;
alter table public.drivers enable row level security;

drop policy if exists "Parents can view own link" on public.parents;
create policy "Parents can view own link"
on public.parents
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Drivers can view own record" on public.drivers;
create policy "Drivers can view own record"
on public.drivers
for select
to authenticated
using (user_id = auth.uid());
