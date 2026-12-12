grant usage on schema public to anon, authenticated;

grant select on table public.colleges to anon, authenticated;

alter table public.colleges enable row level security;

drop policy if exists "Public can view verified colleges" on public.colleges;

create policy "Public can view verified colleges"
on public.colleges
for select
to anon, authenticated
using (verification_status = 'verified');
