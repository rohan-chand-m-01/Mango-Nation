import type { Fiber, IntendedUse, Product, Texture, Variant } from './types';

export const money = (paise: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format(paise / 100);

export function firstVariant(product: Product): Variant | undefined {
  return product.variants.find((v) => v.stock > 0) ?? product.variants[0];
}

export interface CatalogFilter {
  q: string;
  variety: string;
  origin: string;
  maxPrice: string;
  weight: string;
  available: boolean;
  sweetness: string;
  texture: string;
  sort: string;
}

export const defaultFilter: CatalogFilter = {
  q: '', variety: '', origin: '', maxPrice: '', weight: '', available: false, sweetness: '', texture: '', sort: 'featured',
};

export function filterCatalog(products: Product[], filter: CatalogFilter) {
  const terms = filter.q.trim().toLocaleLowerCase('en-IN').split(/\s+/).filter(Boolean);
  const eligibleVariants = (p: Product) => p.variants.filter((v) =>
    (!filter.weight || v.weightGrams === Number(filter.weight)) &&
    (!filter.maxPrice || v.pricePaise <= Number(filter.maxPrice) * 100) &&
    (!filter.available || v.stock > 0));
  const results = products.filter((p) => {
    const searchable = [p.name, p.variety, p.origin, p.region, p.flavor, p.texture, ...p.uses].join(' ').toLocaleLowerCase('en-IN');
    return terms.every((term) => searchable.includes(term)) &&
      (!filter.variety || p.slug === filter.variety || p.variety === filter.variety) &&
      (!filter.origin || p.region === filter.origin) && (!filter.texture || p.texture === filter.texture) &&
      (!filter.sweetness || Number(filter.sweetness) === p.sweetness) && eligibleVariants(p).length > 0;
  });
  const price = (p: Product) => Math.min(...eligibleVariants(p).map((v) => v.pricePaise));
  if (filter.sort === 'price-asc') return results.sort((a, b) => price(a) - price(b));
  if (filter.sort === 'price-desc') return results.sort((a, b) => price(b) - price(a));
  if (filter.sort === 'name') return results.sort((a, b) => a.name.localeCompare(b.name));
  return results.sort((a, b) => Number(b.featured) - Number(a.featured));
}

export interface Preferences {
  sweetness: number; tanginess: number; fiber: Fiber | ''; texture: Texture | ''; use: IntendedUse | '';
}

export function recommend(products: Product[], preferences: Preferences) {
  const score = (p: Product) =>
    (preferences.sweetness ? 4 - Math.abs(preferences.sweetness - p.sweetness) : 0) +
    (preferences.tanginess ? 4 - Math.abs(preferences.tanginess - p.tanginess) : 0) +
    (preferences.fiber && p.fiber === preferences.fiber ? 4 : 0) +
    (preferences.texture && p.texture === preferences.texture ? 4 : 0) +
    (preferences.use && p.uses.includes(preferences.use) ? 5 : 0);
  return products.filter((p) => p.variants.some((v) => v.stock > 0))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name)).slice(0, 3);
}
