'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Heart, Plus } from 'lucide-react';
import { useState } from 'react';
import { useBag } from '@/lib/commerce/bag';
import type { Product, Variant } from '@/lib/catalog/types';
import { firstVariant } from '@/lib/catalog/query';
import { VariantPrice } from './VariantPrice';
import styles from './catalog.module.css';

export function bagLine(product: Product, v: Variant) {
  return { variantId: v.id, productSlug: product.slug, name: product.name, weight: v.label, price: v.pricePaise / 100, image: product.image, available: v.stock };
}

export function ProductCard({product, preferredWeight}: {product: Product; preferredWeight?: number}) {
  const initial = product.variants.find((v) => v.weightGrams === preferredWeight) ?? firstVariant(product);
  const [selected, setSelected] = useState(initial?.id ?? '');
  const v = product.variants.find((item) => item.id === selected) ?? initial;
  const add = useBag((s) => s.add);
  const saved = useBag((s) => s.wishlist.includes(product.slug));
  const toggle = useBag((s) => s.toggleWishlist);
  return <article className={styles.card}>
    <div className={styles.cardImage}>
      <Link href={'/shop/' + product.slug} aria-label={'Discover ' + product.name}>
        {product.image && <Image src={product.image} alt={product.name + ' mangoes'} fill sizes="(max-width:600px) 48vw, (max-width:1000px) 33vw, 320px" unoptimized={product.image.startsWith('https://')}/>}
      </Link>
      <button type="button" className={styles.heart} onClick={() => toggle(product.slug)} aria-label={(saved ? 'Remove ' : 'Save ') + product.name + (saved ? ' from' : ' to') + ' wishlist'} aria-pressed={saved}><Heart size={17} fill={saved ? 'currentColor' : 'none'}/></button>
    </div>
    <p className={styles.location}>{product.origin}, {product.region}</p>
    <h3><Link href={'/shop/' + product.slug}>{product.name}</Link></h3>
    <p className={styles.flavor}>{product.flavor}</p>
    <div className={styles.cardOrder}>
      <div><VariantPrice variant={v}/>{v && <select aria-label={product.name + ' pack weight'} value={v.id} onChange={(e) => setSelected(e.target.value)}>
        {product.variants.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>}</div>
      <button type="button" className={styles.cardAdd} aria-label={'Add ' + product.name + ' to bag'} disabled={!v || v.stock < 1} onClick={() => v && add(bagLine(product,v))}><Plus size={18}/></button>
    </div>
    {(!v || v.stock < 1) && <span className={styles.unavailable}>Currently unavailable</span>}
  </article>;
}
