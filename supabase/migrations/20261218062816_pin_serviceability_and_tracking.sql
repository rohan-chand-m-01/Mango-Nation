begin;

create table public.delivery_coverage (
  id uuid primary key default gen_random_uuid(),
  pin text not null check (pin ~ '^[1-9][0-9]{5}$'),
  delivery text not null check (delivery in ('standard', 'express')),
  min_days integer not null,
  max_days integer not null,
  constraint delivery_coverage_window check (min_days between 0 and 365 and max_days between min_days and 365),
  unique (pin, delivery)
);

alter table public.delivery_coverage enable row level security;
revoke all on public.delivery_coverage from public, anon, authenticated;
grant select, insert, update, delete on public.delivery_coverage to authenticated, service_role;
create policy admin_delivery_coverage on public.delivery_coverage for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

alter table public.orders
  add column delivery_min_days integer,
  add column delivery_max_days integer,
  add constraint order_delivery_window check (
    (delivery_min_days is null and delivery_max_days is null)
    or (delivery_min_days is not null and delivery_max_days is not null
        and delivery_min_days between 0 and 365 and delivery_max_days between delivery_min_days and 365)
  );

-- Check current coverage in the same transaction as stock reservation.
create function public.set_order_delivery_window() returns trigger
language plpgsql set search_path = '' as $$
begin
  select min_days, max_days into new.delivery_min_days, new.delivery_max_days
    from public.delivery_coverage
    where pin = new.shipping_address->>'pin' and delivery = new.delivery
    for share;
  if not found then raise exception 'pin_unavailable'; end if;
  return new;
end $$;
revoke all on function public.set_order_delivery_window() from public, anon, authenticated;

create trigger set_order_delivery_window before insert on public.orders
  for each row execute function public.set_order_delivery_window();

create or replace function public.update_fulfilment(p_order uuid,p_status text,p_carrier text,p_tracking text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_status text;
  carrier_name text := nullif(btrim(p_carrier), '');
  tracking_reference text := nullif(btrim(p_tracking), '');
begin
  if not public.is_admin() then raise exception 'Forbidden'; end if;
  select status into strict current_status from public.orders where id = p_order for update;
  if not ((current_status = 'confirmed' and p_status = 'packed')
      or (current_status = 'packed' and p_status = 'shipped')
      or (current_status = 'shipped' and p_status = 'delivered')) then
    raise exception 'Unsupported transition';
  end if;

  if p_status = 'shipped' and (carrier_name is null or tracking_reference is null
      or char_length(carrier_name) > 100 or char_length(tracking_reference) > 160) then
    raise exception 'tracking_required';
  end if;

  update public.orders set status = p_status where id = p_order;
  insert into public.shipments(order_id, status, carrier, tracking_number)
  values (p_order, p_status, case when p_status = 'shipped' then carrier_name end,
    case when p_status = 'shipped' then tracking_reference end);
end $$;

commit;
