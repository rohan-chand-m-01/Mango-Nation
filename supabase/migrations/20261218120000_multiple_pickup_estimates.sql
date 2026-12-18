begin;

-- Use the shortest estimated window among known pickup locations.
create function public.india_delivery_window_for_pickups(p_origins text[], p_destination text)
returns table(min_days integer, max_days integer)
language plpgsql stable as $$
begin
  if coalesce(cardinality(p_origins), 0) = 0 then
    return query select 3, 4;
    return;
  end if;
  return query
    select w.min_days, w.max_days
    from public.india_pin_locations origin
    cross join lateral public.india_delivery_window(origin.pin, p_destination) w
    where origin.pin = any(p_origins)
    order by w.max_days, w.min_days
    limit 1;
  if not found then
    return query select 4, 7;
  end if;
end $$;

create or replace function public.estimate_india_delivery(p_pin text, p_delivery text)
returns table(min_days integer, max_days integer)
language plpgsql stable as $$
declare
  config jsonb;
  origins text[] := array[]::text[];
begin
  if coalesce(p_pin, '') !~ '^[1-9][0-9]{5}$'
    or coalesce(p_delivery, '') not in ('standard', 'express') then return; end if;
  return query select c.min_days, c.max_days from public.delivery_coverage c
    where c.pin = p_pin and c.delivery = p_delivery;
  if found then return; end if;
  select value into config from public.site_settings where key = 'delivery';
  if p_delivery = 'standard' and config->>'indiaWideEstimates' = 'true' then
    if jsonb_typeof(config->'pickupPins') = 'array' then
      origins := array(select jsonb_array_elements_text(config->'pickupPins'));
    end if;
    if cardinality(origins) = 0 and coalesce(config->>'pickupPin', '') <> '' then
      origins := array[config->>'pickupPin'];
    end if;
    return query select * from public.india_delivery_window_for_pickups(origins, p_pin);
  end if;
end $$;

update public.site_settings
  set value = value || '{"pickupPins":["600067","601201"],"pickupPin":""}'::jsonb
  where key = 'delivery';

commit;
