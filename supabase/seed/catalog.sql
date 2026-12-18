-- Development fixtures. Do not apply to a production store.
-- Existing stock and prices are preserved when this script is re-run.
begin;
insert into public.mango_varieties (id, name) values
  ('a2000000-0000-4000-8000-000000000001', 'Hapus'),
  ('a2000000-0000-4000-8000-000000000002', 'Gir Kesar'),
  ('a2000000-0000-4000-8000-000000000003', 'Benishan'),
  ('a2000000-0000-4000-8000-000000000004', 'Dashehari'),
  ('a2000000-0000-4000-8000-000000000005', 'Banarasi Langra'),
  ('a2000000-0000-4000-8000-000000000006', 'Bangalora'),
  ('a2000000-0000-4000-8000-000000000007', 'Mallika'),
  ('a2000000-0000-4000-8000-000000000008', 'Imam Pasand')
on conflict do nothing;

insert into public.products (id, slug, name, variety_id, origin, region, flavor, description, sweetness, tanginess, fiber, texture, uses, season_months, featured, storage, ripening, status) values
  ('a1000000-0000-4000-8000-000000000001', 'alphonso', 'Alphonso', 'a2000000-0000-4000-8000-000000000001', 'Ratnagiri', 'Maharashtra', 'Rich, fragrant and buttery.', 'Slice into an Alphonso and the first thing you notice is its perfume. Beneath the golden skin is deep orange flesh with a silky finish.', 5, 2, 'Smooth', 'Creamy', array['Eating fresh','Desserts','Gifting'], array[3,4,5,6], true, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000002', 'kesar', 'Kesar', 'a2000000-0000-4000-8000-000000000002', 'Gir', 'Gujarat', 'Floral, mellow and honey-sweet.', 'Named for its saffron-coloured flesh, Kesar has a rounded sweetness that comes through beautifully in aamras and chilled mango shakes.', 5, 1, 'Smooth', 'Creamy', array['Eating fresh','Shakes','Desserts','Gifting'], array[4,5,6,7], true, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000003', 'banganapalli', 'Banganapalli', 'a2000000-0000-4000-8000-000000000003', 'Nandyal', 'Andhra Pradesh', 'Clean, gently sweet and firm.', 'An elongated mango with generous cheeks, pale golden flesh and a clean bite. Cut thick slices for a breakfast platter or summer salad.', 4, 2, 'Smooth', 'Firm', array['Eating fresh','Gifting'], array[4,5,6], true, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000004', 'dasheri', 'Dasheri', 'a2000000-0000-4000-8000-000000000004', 'Malihabad', 'Uttar Pradesh', 'Honeyed, juicy and aromatic.', 'Slender and intensely fragrant, this North Indian favourite has bright flesh and a soft, juicy bite. Serve it chilled on a warm afternoon.', 5, 1, 'Light fibre', 'Juicy', array['Eating fresh','Shakes'], array[6,7], true, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000005', 'langra', 'Langra', 'a2000000-0000-4000-8000-000000000005', 'Varanasi', 'Uttar Pradesh', 'Citrusy, fragrant and sweet.', 'Green skin can linger even when a Langra is ripe. Inside, golden flesh carries a sweet citrus edge that makes each mouthful lively.', 4, 3, 'Light fibre', 'Juicy', array['Eating fresh','Shakes'], array[6,7,8], false, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000006', 'totapuri', 'Totapuri', 'a2000000-0000-4000-8000-000000000006', 'Kolar', 'Karnataka', 'Bright, tart and crisp.', 'Easy to recognise by its curved, beak-like tip, Totapuri brings bright acidity and firm flesh to chutneys and salads. Unripe fruit suits pickling.', 2, 5, 'Light fibre', 'Firm', array['Pickles','Eating fresh'], array[5,6,7], false, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000007', 'mallika', 'Mallika', 'a2000000-0000-4000-8000-000000000007', 'Bengaluru Rural', 'Karnataka', 'Silky with notes of citrus.', 'A cross of Neelum and Dasheri, Mallika combines a fine texture with a fragrant citrus finish. Let its aroma develop before slicing.', 4, 3, 'Smooth', 'Creamy', array['Eating fresh','Desserts'], array[6,7], false, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published'),
  ('a1000000-0000-4000-8000-000000000008', 'himayat', 'Himayat', 'a2000000-0000-4000-8000-000000000008', 'Sangareddy', 'Telangana', 'Delicate, buttery and fragrant.', 'Also known as Imam Pasand, Himayat has a delicate fragrance, yielding flesh and a lingering sweetness. Enjoy it simply, a spoonful at a time.', 5, 2, 'Smooth', 'Creamy', array['Eating fresh','Gifting','Desserts'], array[5,6,7], false, 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.', 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.', 'published')
on conflict do nothing;

insert into public.product_images (product_id, url, alt, sort_order) values
  ('a1000000-0000-4000-8000-000000000001', '/images/alphonso.webp', 'Alphonso mangoes', 0),
  ('a1000000-0000-4000-8000-000000000002', '/images/kesar.webp', 'Kesar mangoes', 0),
  ('a1000000-0000-4000-8000-000000000003', '/images/banganapalli.webp', 'Banganapalli mangoes', 0),
  ('a1000000-0000-4000-8000-000000000004', '/images/dasheri.webp', 'Dasheri mangoes', 0),
  ('a1000000-0000-4000-8000-000000000005', '/images/langra.webp', 'Langra mangoes', 0),
  ('a1000000-0000-4000-8000-000000000006', '/images/totapuri.webp', 'Totapuri mangoes', 0),
  ('a1000000-0000-4000-8000-000000000007', '/images/mallika.webp', 'Mallika mangoes', 0),
  ('a1000000-0000-4000-8000-000000000008', '/images/himayat.webp', 'Himayat mangoes', 0)
on conflict do nothing;

insert into public.product_variants (id, product_id, weight_grams, label, price_paise) values
  ('a3000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 1000, '1 kg', 85000),
  ('a3000000-0000-4000-8001-000000000001', 'a1000000-0000-4000-8000-000000000001', 3000, '3 kg', 247000),
  ('a3000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002', 1000, '1 kg', 68000),
  ('a3000000-0000-4000-8001-000000000002', 'a1000000-0000-4000-8000-000000000002', 3000, '3 kg', 196000),
  ('a3000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003', 1000, '1 kg', 49000),
  ('a3000000-0000-4000-8001-000000000003', 'a1000000-0000-4000-8000-000000000003', 3000, '3 kg', 139000),
  ('a3000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004', 1000, '1 kg', 56000),
  ('a3000000-0000-4000-8001-000000000004', 'a1000000-0000-4000-8000-000000000004', 3000, '3 kg', 160000),
  ('a3000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', 1000, '1 kg', 59000),
  ('a3000000-0000-4000-8001-000000000005', 'a1000000-0000-4000-8000-000000000005', 3000, '3 kg', 169000),
  ('a3000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000006', 1000, '1 kg', 36000),
  ('a3000000-0000-4000-8001-000000000006', 'a1000000-0000-4000-8000-000000000006', 3000, '3 kg', 100000),
  ('a3000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000007', 1000, '1 kg', 62000),
  ('a3000000-0000-4000-8001-000000000007', 'a1000000-0000-4000-8000-000000000007', 3000, '3 kg', 178000),
  ('a3000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000008', 1000, '1 kg', 94000),
  ('a3000000-0000-4000-8001-000000000008', 'a1000000-0000-4000-8000-000000000008', 3000, '3 kg', 274000)
on conflict do nothing;

insert into public.inventory (variant_id, stock) values
  ('a3000000-0000-4000-8000-000000000001', 12),
  ('a3000000-0000-4000-8001-000000000001', 15),
  ('a3000000-0000-4000-8000-000000000002', 19),
  ('a3000000-0000-4000-8001-000000000002', 22),
  ('a3000000-0000-4000-8000-000000000003', 26),
  ('a3000000-0000-4000-8001-000000000003', 29),
  ('a3000000-0000-4000-8000-000000000004', 14),
  ('a3000000-0000-4000-8001-000000000004', 17),
  ('a3000000-0000-4000-8000-000000000005', 21),
  ('a3000000-0000-4000-8001-000000000005', 24),
  ('a3000000-0000-4000-8000-000000000006', 28),
  ('a3000000-0000-4000-8001-000000000006', 12),
  ('a3000000-0000-4000-8000-000000000007', 16),
  ('a3000000-0000-4000-8001-000000000007', 19),
  ('a3000000-0000-4000-8000-000000000008', 23),
  ('a3000000-0000-4000-8001-000000000008', 0)
on conflict do nothing;

insert into public.product_images(product_id,url,alt,sort_order)
select id,'/images/' || slug || '-detail.webp','Sliced ' || name || ' mango',1
from public.products where id::text like 'a1000000-0000-4000-8000-%'
on conflict do nothing;
commit;
