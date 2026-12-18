import type { Metadata } from 'next';
import { getProducts } from '@/lib/catalog/data';
import { ShopBrowser } from '@/components/catalog/ShopBrowser';

export const metadata: Metadata = {
  title: 'Shop Mangoes',
  description: 'Shop Indian mango varieties by flavour, origin and pack size at Mango Nation.',
  alternates: { canonical: '/shop' },
  openGraph: {title:'Shop Mangoes | Mango Nation',description:'Explore the orchard collection.'},
};
export default async function ShopPage({searchParams}: {searchParams: Promise<Record<string,string|string[]|undefined>>}) {
  const [products,params] = await Promise.all([getProducts(),searchParams]);
  const qs = new URLSearchParams();
  for (const [k,v] of Object.entries(params)) if (typeof v === 'string') qs.set(k,v);
  return <ShopBrowser products={products} initialQuery={qs.toString()} key={qs.toString()}/>;
}
