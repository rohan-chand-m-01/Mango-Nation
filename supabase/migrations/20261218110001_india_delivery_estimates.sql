begin;

-- Planning estimates in calendar days. These are not carrier commitments.
create function public.india_delivery_window(p_origin text, p_destination text)
returns table(min_days integer, max_days integer)
language plpgsql stable as $$
declare
  origin_lat double precision;
  origin_lon double precision;
  destination_lat double precision;
  destination_lon double precision;
  a double precision;
  distance_km double precision;
begin
  if coalesce(p_origin, '') = '' then
    return query select 3, 4;
    return;
  end if;
  select latitude, longitude into origin_lat, origin_lon
    from public.india_pin_locations where pin = p_origin;
  select latitude, longitude into destination_lat, destination_lon
    from public.india_pin_locations where pin = p_destination;
  if origin_lat is null or destination_lat is null then
    return query select 4, 7;
    return;
  end if;
  a := power(sin(radians(destination_lat - origin_lat) / 2), 2)
    + cos(radians(origin_lat)) * cos(radians(destination_lat))
    * power(sin(radians(destination_lon - origin_lon) / 2), 2);
  distance_km := 12742 * asin(sqrt(least(1.0, greatest(0.0, a))));
  if distance_km <= 1000 then
    return query select 3, 4;
  elsif distance_km <= 2000 then
    return query select 4, 5;
  else
    return query select 5, 7;
  end if;
end $$;

create function public.estimate_india_delivery(p_pin text, p_delivery text)
returns table(min_days integer, max_days integer)
language plpgsql stable as $$
declare
  config jsonb;
begin
  if coalesce(p_pin, '') !~ '^[1-9][0-9]{5}$'
    or coalesce(p_delivery, '') not in ('standard', 'express') then return; end if;
  return query select c.min_days, c.max_days from public.delivery_coverage c
    where c.pin = p_pin and c.delivery = p_delivery;
  if found then return; end if;
  select value into config from public.site_settings where key = 'delivery';
  if p_delivery = 'standard' and config->>'indiaWideEstimates' = 'true' then
    return query select * from public.india_delivery_window(config->>'pickupPin', p_pin);
  end if;
end $$;

create or replace function public.set_order_delivery_window() returns trigger
language plpgsql set search_path = '' as $$
begin
  select min_days, max_days into new.delivery_min_days, new.delivery_max_days
    from public.estimate_india_delivery(new.shipping_address->>'pin', new.delivery);
  if not found then raise exception 'pin_unavailable'; end if;
  return new;
end $$;

update public.site_settings
  set value = value || '{"indiaWideEstimates":true}'::jsonb
  where key = 'delivery';

commit;
