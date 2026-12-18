import { money } from '@/lib/catalog/query';
import type { Variant } from '@/lib/catalog/types';
import styles from './catalog.module.css';

export function VariantPrice({ variant }: { variant?: Variant }) {
  if (!variant) return <strong>Unavailable</strong>;
  const regular = variant.regularPricePaise;
  if (regular == null) return <strong>{money(variant.pricePaise)}</strong>;

  return <span className={styles.variantPrice}>
    <strong><span className={styles.priceLabel}>Sale price </span>{money(variant.pricePaise)}</strong>
    <s><span className={styles.priceLabel}>Regular price </span>{money(regular)}</s>
  </span>;
}
