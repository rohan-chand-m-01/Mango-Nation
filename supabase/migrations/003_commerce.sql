create table public.carts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users on delete cascade,
  revision bigint not null default 0, updated_at timestamptz not null default now()
);
create table public.cart_items (
  cart_id uuid references public.carts on delete cascade, variant_id uuid references public.product_variants on delete cascade,
  quantity int not null check (quantity between 1 and 99), primary key (cart_id,variant_id)
);
create table public.wishlists (
  user_id uuid references auth.users on delete cascade, product_id uuid references public.products on delete cascade,
  created_at timestamptz not null default now(), primary key(user_id,product_id)
);
create table public.coupons (
  id uuid primary key default gen_random_uuid(), code text not null unique check(code ~ '^[A-Z0-9_-]{1,32}$'),
  percent_off int not null check(percent_off between 1 and 99), min_subtotal_paise int not null default 0 check(min_subtotal_paise >= 0),
  active boolean not null default true, expires_at timestamptz, created_at timestamptz not null default now()
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete set null,
  request_id uuid not null unique, access_hash text not null, fingerprint text not null,
  email text not null, shipping_address jsonb not null, delivery text not null check(delivery in ('standard','express')),
  status text not null check(status in ('awaiting_payment','confirmed','packed','shipped','delivered','cancelled','expired','payment_review')),
  payment_method text not null check(payment_method in ('razorpay','cod')),
  subtotal_paise int not null check(subtotal_paise > 0), discount_paise int not null default 0 check(discount_paise >= 0),
  shipping_paise int not null check(shipping_paise >= 0), total_paise int not null check(total_paise = subtotal_paise - discount_paise + shipping_paise),
  coupon_code text, provider_order_id text unique, expires_at timestamptz, created_at timestamptz not null default now()
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders,
  variant_id uuid not null references public.product_variants, seller_id uuid references public.sellers on delete set null,
  product_name text not null, weight text not null, unit_price_paise int not null check(unit_price_paise > 0),
  quantity int not null check(quantity between 1 and 99), unique(order_id,variant_id)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders,
  provider text not null default 'razorpay', provider_payment_id text not null unique, status text not null,
  amount_paise int not null check(amount_paise > 0), created_at timestamptz not null default now()
);
create table public.shipments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders,
  status text not null, carrier text, tracking_number text, created_at timestamptz not null default now()
);
create table public.commerce_limits (bucket text primary key, count int not null, expires_at timestamptz not null);
create index commerce_limits_expiry on public.commerce_limits(expires_at);
create index orders_user_date on public.orders(user_id,created_at desc);
create index orders_pending_expiry on public.orders(expires_at) where status='awaiting_payment';
create index order_items_seller on public.order_items(seller_id,order_id);
create index payments_order on public.payments(order_id);
create index shipments_order on public.shipments(order_id,created_at);

alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.shipments enable row level security;
alter table public.commerce_limits enable row level security;
create policy own_cart on public.carts for select to authenticated using (user_id=auth.uid());
create policy own_cart_items on public.cart_items for select to authenticated using (exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid()));
create policy own_wishlist on public.wishlists for select to authenticated using (user_id=auth.uid());
create policy authorized_orders on public.orders for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy authorized_order_items on public.order_items for select to authenticated using (
  public.is_admin() or public.is_seller(seller_id) or exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid())
);
create policy own_payments on public.payments for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id));
create policy own_shipments on public.shipments for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id));
create policy admin_coupons on public.coupons for all to authenticated using (public.is_admin()) with check(public.is_admin());
create policy admin_orders on public.orders for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy admin_shipments on public.shipments for all to authenticated using(public.is_admin()) with check(public.is_admin());

create function public.commerce_rate_limit(p_bucket text,p_max int) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
  delete from public.commerce_limits where expires_at < now();
  insert into public.commerce_limits values(p_bucket,1,now()+interval '1 minute')
  on conflict(bucket) do update set count=public.commerce_limits.count+1 returning count into n;
  return n <= p_max;
end $$;

create function public.save_commerce_bag(p_user uuid,p_revision bigint,p_lines jsonb,p_slugs text[]) returns bigint
language plpgsql security definer set search_path='' as $$
declare c public.carts;
begin
  insert into public.carts(user_id) values(p_user) on conflict(user_id) do nothing;
  select * into strict c from public.carts where user_id=p_user for update;
  if c.revision <> p_revision then raise exception 'bag_changed'; end if;
  delete from public.cart_items where cart_id=c.id;
  insert into public.cart_items(cart_id,variant_id,quantity)
    select c.id,v.id,l.quantity from jsonb_to_recordset(p_lines) l("variantId" uuid,quantity int)
    join public.product_variants v on v.id=l."variantId" join public.products p on p.id=v.product_id and p.status='published';
  delete from public.wishlists where user_id=p_user;
  insert into public.wishlists(user_id,product_id) select p_user,id from public.products where slug=any(p_slugs) and status='published';
  update public.carts set revision=revision+1,updated_at=now() where id=c.id returning revision into c.revision;
  return c.revision;
end $$;

create function public.expire_commerce_orders() returns int language plpgsql security definer set search_path='' as $$
declare o record; n int:=0;
begin
  for o in select id from public.orders where status='awaiting_payment' and expires_at<=now() order by id for update skip locked limit 100 loop
    perform i.variant_id from public.inventory i join public.order_items l on l.variant_id=i.variant_id where l.order_id=o.id order by i.variant_id for update of i;
    update public.inventory i set stock=i.stock+l.quantity from public.order_items l where l.order_id=o.id and l.variant_id=i.variant_id;
    update public.orders set status='expired' where id=o.id;
    n:=n+1;
  end loop;
  return n;
end $$;

create function public.reserve_commerce_order(p_request uuid,p_hash text,p_fingerprint text,p_user uuid,p_address jsonb,p_lines jsonb,
  p_delivery text,p_method text,p_coupon text,p_expected int) returns uuid language plpgsql security definer set search_path='' as $$
declare
  o public.orders; c public.coupons; cfg jsonb; item record; sub int:=0; disc int:=0; shipping int; n int:=0; pin text:=p_address->>'pin';
begin
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  select * into o from public.orders where request_id=p_request;
  if found then
    if o.access_hash<>p_hash or o.fingerprint<>p_fingerprint or o.user_id is distinct from p_user then raise exception 'checkout_changed'; end if;
    return o.id;
  end if;
  if jsonb_array_length(p_lines) not between 1 and 50 or p_method not in ('cod','razorpay') or p_delivery not in ('standard','express') then raise exception 'invalid_request'; end if;
  select value into cfg from public.site_settings where key='delivery' for share;
  if p_method='cod' and not coalesce((cfg->>'codEnabled')::boolean,false) then raise exception 'cod_unavailable'; end if;
  if p_delivery='express' and not coalesce((cfg->>'expressEnabled')::boolean,false) then raise exception 'express_unavailable'; end if;
  if pin !~ '^[1-9][0-9]{5}$' or (jsonb_array_length(coalesce(cfg->'pinPrefixes','[]'))>0 and not exists(
    select 1 from jsonb_array_elements_text(cfg->'pinPrefixes') prefix where starts_with(pin,prefix))) then raise exception 'pin_unavailable'; end if;
  for item in select v.id,v.price_paise,i.stock,l.quantity from jsonb_to_recordset(p_lines) l("variantId" uuid,quantity int)
    join public.product_variants v on v.id=l."variantId" join public.products p on p.id=v.product_id and p.status='published'
    join public.inventory i on i.variant_id=v.id order by v.id for update of i,v,p loop
    if item.quantity not between 1 and 99 or item.quantity>item.stock then raise exception 'stock_changed'; end if;
    sub:=sub+item.price_paise*item.quantity; n:=n+1;
  end loop;
  if n<>jsonb_array_length(p_lines) then raise exception 'stock_changed'; end if;
  if nullif(p_coupon,'') is not null then
    select * into c from public.coupons where code=p_coupon and active and (expires_at is null or expires_at>now()) and min_subtotal_paise<=sub for share;
    if not found then raise exception 'coupon_unavailable'; end if;
    disc:=floor(sub::numeric*c.percent_off/100);
  end if;
  shipping:=case when p_delivery='express' then coalesce((cfg->>'expressPaise')::int,15000)
    when sub-disc>=coalesce((cfg->>'freeAbovePaise')::int,150000) then 0 else coalesce((cfg->>'standardPaise')::int,8000) end;
  if sub-disc+shipping<>p_expected then raise exception 'total_changed'; end if;
  insert into public.orders(request_id,access_hash,fingerprint,user_id,email,shipping_address,delivery,payment_method,status,
    subtotal_paise,discount_paise,shipping_paise,total_paise,coupon_code,expires_at)
    values(p_request,p_hash,p_fingerprint,p_user,p_address->>'email',p_address,p_delivery,p_method,
      case when p_method='cod' then 'confirmed' else 'awaiting_payment' end,sub,disc,shipping,p_expected,nullif(p_coupon,''),
      case when p_method='razorpay' then now()+interval '20 minutes' end) returning * into o;
  insert into public.order_items(order_id,variant_id,seller_id,product_name,weight,unit_price_paise,quantity)
    select o.id,v.id,p.seller_id,p.name,v.label,v.price_paise,l.quantity from jsonb_to_recordset(p_lines) l("variantId" uuid,quantity int)
    join public.product_variants v on v.id=l."variantId" join public.products p on p.id=v.product_id;
  update public.inventory i set stock=i.stock-l.quantity from public.order_items l where l.order_id=o.id and l.variant_id=i.variant_id;
  return o.id;
end $$;

create function public.capture_commerce_payment(p_provider_order text,p_payment text,p_amount int) returns uuid
language plpgsql security definer set search_path='' as $$
declare o public.orders; prior public.payments;
begin
  select * into strict o from public.orders where provider_order_id=p_provider_order for update;
  if o.payment_method<>'razorpay' or o.total_paise<>p_amount then raise exception 'payment_mismatch'; end if;
  select * into prior from public.payments where provider_payment_id=p_payment;
  if found then
    if prior.order_id<>o.id or prior.amount_paise<>p_amount then raise exception 'payment_mismatch'; end if;
    return o.id;
  end if;
  insert into public.payments(order_id,provider_payment_id,status,amount_paise) values(o.id,p_payment,'captured',p_amount);
  -- A late capture after stock was released needs reconciliation before fulfilment.
  update public.orders set status=case when o.status='awaiting_payment' then 'confirmed' else 'payment_review' end, expires_at=null where id=o.id;
  return o.id;
end $$;

revoke all on function public.commerce_rate_limit(text,int),public.save_commerce_bag(uuid,bigint,jsonb,text[]),
  public.expire_commerce_orders(),public.reserve_commerce_order(uuid,text,text,uuid,jsonb,jsonb,text,text,text,int),
  public.capture_commerce_payment(text,text,int) from public, anon, authenticated;
grant execute on function public.commerce_rate_limit(text,int),public.save_commerce_bag(uuid,bigint,jsonb,text[]),
  public.expire_commerce_orders(),public.reserve_commerce_order(uuid,text,text,uuid,jsonb,jsonb,text,text,text,int),
  public.capture_commerce_payment(text,text,int) to service_role;
