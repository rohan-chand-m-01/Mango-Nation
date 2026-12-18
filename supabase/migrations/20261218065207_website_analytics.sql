begin;

create table public.website_events (
  id uuid primary key,
  visit_id uuid not null,
  kind text not null check (kind in ('page_view', 'product_view', 'cart_add', 'checkout_start')),
  created_at timestamptz not null default now()
);
create index website_events_created_at on public.website_events (created_at);
create index website_events_visit on public.website_events (visit_id, created_at);
create unique index website_events_checkout_once on public.website_events (visit_id) where kind = 'checkout_start';
alter table public.website_events enable row level security;
revoke all on public.website_events from public, anon, authenticated;
grant select, insert on public.website_events to service_role;

alter table public.orders add column analytics_visit_id uuid;
create index payments_analytics_captures on public.payments (created_at, order_id)
  where provider = 'razorpay' and status in ('captured', 'partially_refunded', 'refunded');
create index payments_order_created_at on public.payments (order_id, created_at);

create function public.record_website_event(p_id uuid, p_visit uuid, p_kind text)
returns void language sql set search_path = '' as $$
  insert into public.website_events (id, visit_id, kind) values (p_id, p_visit, p_kind)
  on conflict do nothing;
$$;

-- Preserve checkout idempotency and attach a visit only when a new reservation is created.
create function public.reserve_measured_order(
  p_request uuid, p_hash text, p_fingerprint text, p_user uuid, p_address jsonb, p_lines jsonb,
  p_delivery text, p_method text, p_coupon text, p_expected integer, p_visit uuid
) returns uuid language plpgsql set search_path = '' as $$
declare
  order_id uuid;
begin
  -- The existing reservation function takes the same request lock. Avoid attributing a retry.
  perform pg_advisory_xact_lock(hashtextextended(p_request::text, 0));
  if exists (select 1 from public.orders where request_id = p_request) then p_visit := null; end if;
  order_id := public.reserve_commerce_order(p_request, p_hash, p_fingerprint, p_user, p_address, p_lines,
    p_delivery, p_method, p_coupon, p_expected);
  if p_visit is not null and exists (
    select 1 from public.website_events where visit_id = p_visit and created_at >= now() - interval '30 minutes'
  ) then
    update public.orders set analytics_visit_id = p_visit where id = order_id;
  end if;
  return order_id;
end;
$$;

create function public.website_analytics(p_from date, p_to date)
returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from >= 90 then
    raise exception 'Invalid analytics range';
  end if;
  return (
    with bounds as (
      select (p_from::timestamp at time zone 'Asia/Kolkata') as starts_at,
             ((p_to + 1)::timestamp at time zone 'Asia/Kolkata') as ends_at
    ), activity as materialized (
      select visit_id, kind, (created_at at time zone 'Asia/Kolkata')::date as day
      from public.website_events cross join bounds where created_at >= starts_at and created_at < ends_at
    ), visited as (
      select distinct visit_id from activity where kind in ('page_view', 'product_view')
    ), payments_in_range as (
      -- Count an order at its first recorded capture, including captures refunded later.
      select p.order_id, min(p.created_at) as paid_at
      from public.payments p cross join bounds
      where p.created_at >= starts_at and p.created_at < ends_at
        and p.provider = 'razorpay' and p.status in ('captured', 'partially_refunded', 'refunded')
        and not exists (
          select 1 from public.payments earlier
          where earlier.order_id = p.order_id and earlier.created_at < starts_at
            and earlier.provider = 'razorpay' and earlier.status in ('captured', 'partially_refunded', 'refunded')
        )
      group by p.order_id
    ), paid as (
      select o.analytics_visit_id, (p.paid_at at time zone 'Asia/Kolkata')::date as day
      from payments_in_range p join public.orders o on o.id = p.order_id
    ), traffic_by_day as (
      select day, count(*) filter (where kind in ('page_view', 'product_view')) as page_views,
        count(distinct visit_id) filter (where kind in ('page_view', 'product_view')) as visits
      from activity group by day
    ), payments_by_day as (
      select day, count(*) as paid_orders from paid group by day
    ), days as (
      select p_from + offset_days as day from generate_series(0, p_to - p_from) as offset_days
    )
    select jsonb_build_object(
      'pageViews', count(*) filter (where kind in ('page_view', 'product_view')),
      'visits', (select count(*) from visited),
      'productViews', count(*) filter (where kind = 'product_view'),
      'cartAdds', count(*) filter (where kind = 'cart_add'),
      'checkoutStarts', count(*) filter (where kind = 'checkout_start'),
      'paidOrders', (select count(*) from paid),
      'convertedVisits', (select count(distinct visited.visit_id) from visited join paid on analytics_visit_id = visit_id),
      'days', (select jsonb_agg(jsonb_build_object('day', days.day, 'pageViews', coalesce(t.page_views, 0),
        'visits', coalesce(t.visits, 0), 'paidOrders', coalesce(p.paid_orders, 0)) order by days.day)
        from days left join traffic_by_day t using (day) left join payments_by_day p using (day))
    ) from activity
  );
end;
$$;

revoke all on function public.record_website_event(uuid, uuid, text),
  public.reserve_measured_order(uuid, text, text, uuid, jsonb, jsonb, text, text, text, integer, uuid),
  public.website_analytics(date, date) from public, anon, authenticated;
grant execute on function public.record_website_event(uuid, uuid, text),
  public.reserve_measured_order(uuid, text, text, uuid, jsonb, jsonb, text, text, text, integer, uuid),
  public.website_analytics(date, date) to service_role;

commit;
