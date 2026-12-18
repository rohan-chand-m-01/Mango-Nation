import type { Metadata } from 'next';
import { getProducts } from '@/lib/catalog/data';
import { ShopBrowser } from '@/components/catalog/ShopBrowser';

export const metadata: Metadata = {
  title: 'Shop Mangoes',
  description: 'Shop Indian mango varieties by flavour, origin and pack size at Mango Nation.',
  alternates: { canonical: '/shop' },
  openGraph: {title:'Shop Mangoes | Mango Nation',description:'Explore the orchard collection.'},
};
export default async function ShopPage() {
  const products = await getProducts();
  return <ShopBrowser products={products}/>;
}
