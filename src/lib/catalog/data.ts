import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { developmentProducts } from './seed';
import type { Fiber, IntendedUse, Product, ProductReview, Texture } from './types';

function catalogClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url && !key) return null;
  if (!url || !key) throw new Error('Complete the public Supabase URL and key configuration.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

interface CatalogRow {
  id: string; slug: string; name: string; origin: string; region: string; flavor: string;
  description: string; sweetness: number; tanginess: number; fiber: Fiber; texture: Texture;
  uses: IntendedUse[]; season_months: number[]; featured: boolean; storage: string; ripening: string;
  mango_varieties: { name: string };
  product_images: { url: string; sort_order: number }[];
  product_variants: { id: string; weight_grams: number; label: string; price_paise: number; regular_price_paise: number | null; inventory: { stock: number } | null }[];
}

function adapt(p: CatalogRow): Product {
  const images = p.product_images.slice().sort((a,b) => a.sort_order - b.sort_order).map((image) => image.url);
  return {
    id: p.id, slug: p.slug, name: p.name, origin: p.origin, region: p.region, flavor: p.flavor,
    description: p.description, sweetness: p.sweetness, tanginess: p.tanginess, fiber: p.fiber,
    texture: p.texture, uses: p.uses, featured: p.featured, storage: p.storage, ripening: p.ripening,
    variety: p.mango_varieties.name, seasonMonths: p.season_months, image: images[0] ?? '', images,
    variants: p.product_variants.map((v) => ({
      id: v.id, label: v.label, weightGrams: v.weight_grams, pricePaise: v.price_paise,
      regularPricePaise: v.regular_price_paise, stock: v.inventory?.stock ?? 0,
    })).sort((a,b) => a.weightGrams - b.weightGrams),
  };
}

const selection = 'id,slug,name,origin,region,flavor,description,sweetness,tanginess,fiber,texture,uses,season_months,featured,storage,ripening,mango_varieties(name),product_images(url,sort_order),product_variants(id,weight_grams,label,price_paise,regular_price_paise,inventory(stock))';

async function readPublishedProducts(url: string, key: string): Promise<Product[]> {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const products: Product[] = [];
  // PostgREST caps a single response. Keep all pages available to discovery and the sitemap.
  const pageSize = 200;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await db.from('products').select(selection).eq('status','published')
      .order('featured', {ascending: false}).order('id').range(from, from + pageSize - 1);
    if (error) throw new Error('The mango collection could not be loaded.');
    products.push(...(data as unknown as CatalogRow[]).map(adapt));
    if (data.length < pageSize) return products;
  }
}

// The short shared cache keeps public browsing off the database hot path. The
// checkout quote path below deliberately uses getBaseProducts() instead.
const readCachedPublishedProducts = unstable_cache(readPublishedProducts, ['published-catalog-v1'], {
  revalidate: 30,
  tags: ['catalog'],
});

export const getBaseProducts = cache(async (): Promise<Product[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url && !key) return developmentProducts;
  if (!url || !key) throw new Error('Complete the public Supabase URL and key configuration.');
  return readPublishedProducts(url, key);
});

export const getProducts = cache(async (): Promise<Product[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) return readCachedPublishedProducts(url, key);
  if (url || key) throw new Error('Complete the public Supabase URL and key configuration.');
  const products = developmentProducts;
  const {getSandboxSold} = await import('@/lib/commerce/sandbox');
  const sold = getSandboxSold();
  return products.map((p) => ({...p, variants:p.variants.map((v) => ({
    ...v, stock:Math.max(0,v.stock - (sold[v.id] ?? 0)),
  }))}));
});

export const getProduct = cache(async (slug: string): Promise<Product | undefined> => {
  return (await getProducts()).find((p) => p.slug === slug);
});

export async function getReviews(productId: string): Promise<ProductReview[]> {
  const db = catalogClient();
  if (!db) return [];
  const { data, error } = await db.from('reviews').select('id,rating,body,created_at')
    .eq('product_id', productId).eq('approved',true).order('created_at',{ascending:false}).limit(12);
  if (error) throw new Error('The product reviews could not be loaded.');
  return data ?? [];
}
