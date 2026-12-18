begin;

-- Keep price_paise as the selling price used by checkout and order snapshots.
alter table public.product_variants
  add column regular_price_paise integer,
  add constraint product_variants_regular_price_above_sale
    check (regular_price_paise > price_paise);

create function public.create_variant_with_stock(
  p_product uuid, p_label text, p_grams integer, p_price integer, p_regular_price integer
) returns void language plpgsql security definer set search_path = '' as $$
declare
  variant_id uuid;
begin
  if not public.is_admin() then raise exception 'Forbidden'; end if;
  insert into public.product_variants (product_id, label, weight_grams, price_paise, regular_price_paise)
  values (p_product, p_label, p_grams, p_price, p_regular_price)
  returning id into variant_id;
  insert into public.inventory (variant_id, stock) values (variant_id, 0);
end;
$$;

revoke all on function public.create_variant_with_stock(uuid,text,integer,integer,integer) from public, anon;
grant execute on function public.create_variant_with_stock(uuid,text,integer,integer,integer) to authenticated;

commit;
