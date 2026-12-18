-- Public catalog. Run before marketplace and checkout migrations.
create extension if not exists pgcrypto;

create table public.mango_varieties (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 120),
  seller_id uuid,
  variety_id uuid not null references public.mango_varieties(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft','pending','published','rejected')),
  origin text not null,
  region text not null,
  flavor text not null,
  description text not null,
  sweetness smallint not null check (sweetness between 1 and 5),
  tanginess smallint not null check (tanginess between 1 and 5),
  fiber text not null check (fiber in ('Smooth','Light fibre','Fibrous')),
  texture text not null check (texture in ('Creamy','Firm','Juicy')),
  uses text[] not null default '{}' check (uses <@ array['Eating fresh','Shakes','Desserts','Pickles','Gifting']),
  season_months integer[] not null default '{}' check (season_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]),
  featured boolean not null default false,
  storage text not null,
  ripening text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  weight_grams integer not null check (weight_grams > 0),
  label text not null check (length(trim(label)) between 1 and 80),
  price_paise integer not null check (price_paise > 0),
  created_at timestamptz not null default now(),
  unique (product_id,weight_grams)
);
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null check (url like '/images/%' or url ~ '^https://'),
  alt text not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  unique (product_id,sort_order)
);
create table public.inventory (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  stock integer not null default 0 check (stock >= 0),
  updated_at timestamptz not null default now()
);
create index products_seller_idx on public.products(seller_id);
create index products_variety_idx on public.products(variety_id);
create index products_published_idx on public.products(featured desc, name) where status='published';

alter table public.products enable row level security;
alter table public.mango_varieties enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.product_images enable row level security;
create policy catalog_varieties on public.mango_varieties for select using (true);
create policy published_products on public.products for select using (status='published');
create policy published_variants on public.product_variants for select using (
  exists(select 1 from public.products p where p.id=product_id and p.status='published')
);
create policy published_images on public.product_images for select using (
  exists(select 1 from public.products p where p.id=product_id and p.status='published')
);
create policy published_inventory on public.inventory for select using (
  exists(select 1 from public.product_variants v join public.products p on p.id=v.product_id
         where v.id=variant_id and p.status='published')
);
grant select on public.mango_varieties,public.products,public.product_variants,public.inventory,public.product_images to anon, authenticated;

-- Public reads are appropriate for approved catalog photography. Secure server
-- tooling using the service role is responsible for validating image uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;
