begin;
alter table public.support_requests add constraint support_order_fk foreign key(order_id) references public.orders(id);
create table public.product_categories(id uuid primary key default gen_random_uuid(),name text not null unique,created_at timestamptz not null default now());
alter table public.product_categories enable row level security;
create policy categories_read on public.product_categories for select using(true);
create policy categories_admin on public.product_categories for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select on public.product_categories to anon,authenticated;
grant insert,update,delete on public.product_categories to authenticated;
alter table public.products add column category_id uuid references public.product_categories(id) on delete set null;
grant select on public.orders,public.order_items,public.payments,public.shipments,public.coupons to authenticated;
grant insert,update,delete on public.coupons to authenticated;
grant all on all tables in schema public to service_role;
create function public.operations_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'Forbidden';end if;
 return jsonb_build_object(
  'orders',(select count(*) from public.orders),
  'revenue',(select coalesce(sum(amount_paise),0) from public.payments where status='captured')+
            (select coalesce(sum(total_paise),0) from public.orders where payment_method='cod' and status='delivered'),
  'customers',(select count(*) from public.profiles),
  'lowStock',(select count(*) from public.inventory where stock<=5),
  'distribution',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from public.orders group by status) r),
  'topProducts',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (
   select i.product_name,sum(i.quantity) units,sum(i.unit_price_paise::bigint*i.quantity) total_paise 
   from public.order_items i join public.orders o on o.id=i.order_id where o.status in ('confirmed','packed','shipped','delivered') group by i.product_name order by units desc limit 5) t)
 );
end $$;
create function public.update_fulfilment(p_order uuid,p_status text,p_carrier text,p_tracking text) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
 if not public.is_admin() then raise exception 'Forbidden';end if;
 select * into strict o from public.orders where id=p_order for update;
 if not ((o.status='confirmed' and p_status='packed') or (o.status='packed' and p_status='shipped') or (o.status='shipped' and p_status='delivered')) then raise exception 'Unsupported transition';end if;
 update public.orders set status=p_status where id=p_order;
 insert into public.shipments(order_id,status,carrier,tracking_number) values(p_order,p_status,nullif(p_carrier,''),nullif(p_tracking,''));
end $$;
create function public.adjust_inventory(p_variant uuid,p_change int) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.product_variants v join public.products p on p.id=v.product_id where v.id=p_variant and (public.is_admin() or public.is_seller(p.seller_id))) then raise exception 'Forbidden';end if;
 update public.inventory set stock=stock+p_change,updated_at=now() where variant_id=p_variant and stock+p_change>=0;
 if not found then raise exception 'Insufficient stock';end if;
end $$;
create function public.open_cancellation(p_order uuid,p_message text) returns void language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
 select * into strict o from public.orders where id=p_order and user_id=auth.uid() and status in ('confirmed','packed') for update;
 insert into public.support_requests(user_id,name,email,subject,message,order_id,kind) values(auth.uid(),coalesce(o.shipping_address->>'name','Customer'),o.email,'Cancellation request',p_message,p_order,'cancellation');
end $$;
create function public.submit_review(p_product uuid,p_rating int,p_body text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.orders o join public.order_items oi on oi.order_id=o.id join public.product_variants v on v.id=oi.variant_id where o.user_id=auth.uid() and o.status='delivered' and v.product_id=p_product) then raise exception 'Delivered order required';end if;
 insert into public.reviews(product_id,user_id,rating,body) values(p_product,auth.uid(),p_rating,p_body) on conflict(product_id,user_id) do update set rating=excluded.rating,body=excluded.body,approved=false;
end $$;
create function public.seller_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare sid uuid;
begin
 select s.id into strict sid from public.sellers s where s.user_id=auth.uid() and public.is_seller(s.id);
 return jsonb_build_object('units',(select coalesce(sum(i.quantity),0) from public.order_items i join public.orders o on o.id=i.order_id where i.seller_id=sid and o.status in ('confirmed','packed','shipped','delivered')),
 'sales',(select coalesce(sum(i.unit_price_paise::bigint*i.quantity),0) from public.order_items i join public.orders o on o.id=i.order_id where i.seller_id=sid and o.status in ('confirmed','packed','shipped','delivered')),
 'items',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select i.order_id,i.product_name,i.weight,i.quantity,o.status,o.created_at from public.order_items i join public.orders o on o.id=i.order_id where i.seller_id=sid and o.status in ('confirmed','packed','shipped','delivered') order by o.created_at desc limit 100) t),
 'inventory',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select v.id,p.name,v.label,i.stock from public.products p join public.product_variants v on v.product_id=p.id join public.inventory i on i.variant_id=v.id where p.seller_id=sid order by p.name,v.weight_grams) t)
 );
end $$;
revoke all on function public.operations_overview(),public.update_fulfilment(uuid,text,text,text),public.adjust_inventory(uuid,int),public.open_cancellation(uuid,text),public.submit_review(uuid,int,text),public.seller_overview() from public,anon;
grant execute on function public.operations_overview(),public.update_fulfilment(uuid,text,text,text),public.adjust_inventory(uuid,int),public.open_cancellation(uuid,text),public.submit_review(uuid,int,text),public.seller_overview() to authenticated;

create function public.create_variant_with_stock(p_product uuid,p_label text,p_grams int,p_price int) returns void language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
 if not public.is_admin() then raise exception 'Forbidden';end if;
 insert into public.product_variants(product_id,label,weight_grams,price_paise) values(p_product,p_label,p_grams,p_price) returning id into v;
 insert into public.inventory(variant_id,stock) values(v,0);
end $$;
revoke all on function public.create_variant_with_stock(uuid,text,int,int) from public,anon;
grant execute on function public.create_variant_with_stock(uuid,text,int,int) to authenticated;
commit;
