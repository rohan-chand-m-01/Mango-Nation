-- Keep payment and shipment metadata scoped to the order owner or an admin.
drop policy if exists own_payments on public.payments;
create policy authorized_payments on public.payments
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = payments.order_id
      and (o.user_id = (select auth.uid()) or public.is_admin())
  )
);

drop policy if exists own_shipments on public.shipments;
create policy authorized_shipments on public.shipments
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = shipments.order_id
      and (o.user_id = (select auth.uid()) or public.is_admin())
  )
);

-- Evaluate auth.uid() once per statement instead of once per candidate row.
drop policy if exists own_cart on public.carts;
create policy own_cart on public.carts
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists own_cart_items on public.cart_items;
create policy own_cart_items on public.cart_items
for select to authenticated
using (
  exists (
    select 1 from public.carts c
    where c.id = cart_items.cart_id
      and c.user_id = (select auth.uid())
  )
);

drop policy if exists authorized_order_items on public.order_items;
create policy authorized_order_items on public.order_items
for select to authenticated
using (
  public.is_admin()
  or public.is_seller(seller_id)
  or exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
  )
);

drop policy if exists authorized_orders on public.orders;
create policy authorized_orders on public.orders
for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists own_wishlist on public.wishlists;
create policy own_wishlist on public.wishlists
for select to authenticated
using (user_id = (select auth.uid()));

-- This SECURITY DEFINER function is only for the internal DDL event trigger.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
