begin;

do $$
declare
  demo_operator_id uuid;
  demo_driver_user_id uuid;
begin
  select id
  into demo_operator_id
  from public.operators
  where name = 'CampusLink Transit'
  order by created_at
  limit 1;

  select id
  into demo_driver_user_id
  from public.users
  where email = 'driver.demo2@routebridge.demo'
    and role = 'driver'
  limit 1;

  if demo_operator_id is not null and demo_driver_user_id is not null then
    insert into public.drivers (
      user_id,
      operator_id,
      license_number,
      verification_status
    )
    values (
      demo_driver_user_id,
      demo_operator_id,
      'RB-DEMO-LIC-002',
      'verified'
    )
    on conflict (user_id) do update
    set operator_id = excluded.operator_id,
        license_number = coalesce(public.drivers.license_number, excluded.license_number),
        verification_status = 'verified';

    update public.trips
    set driver_user_id = demo_driver_user_id
    where driver_user_id is null
      and vehicle_id in (
        select id
        from public.vehicles
        where operator_id = demo_operator_id
      );
  end if;
end;
$$;

commit;
