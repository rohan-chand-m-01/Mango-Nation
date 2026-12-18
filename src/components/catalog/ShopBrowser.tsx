'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type {Product} from '@/lib/catalog/types';
import { defaultFilter, filterCatalog, type CatalogFilter } from '@/lib/catalog/query';
import { ProductCard } from './ProductCard';
import styles from './catalog.module.css';

function parseFilters(query: URLSearchParams): CatalogFilter {
  return Object.fromEntries(Object.keys(defaultFilter).map((key) =>
    [key,key === 'available' ? query.get(key) === '1' : query.get(key) ?? defaultFilter[key as keyof CatalogFilter]])) as unknown as CatalogFilter;
}

export function ShopBrowser({products, initialQuery}: {products: Product[]; initialQuery: string}) {
  const [filters,setFilters] = useState<CatalogFilter>(() => parseFilters(new URLSearchParams(initialQuery)));
  const [limit,setLimit] = useState(6);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const onPop = () => {setFilters(parseFilters(new URLSearchParams(window.location.search)));setLimit(6);};
    window.addEventListener('popstate',onPop);
    return () => window.removeEventListener('popstate',onPop);
  }, []);
  function update(patch: Partial<CatalogFilter>) {
    const next = {...filters,...patch};
    setFilters(next);setLimit(6);
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries(next)) if(value && value !== defaultFilter[key as keyof CatalogFilter]) params.set(key,value === true ? '1' : String(value));
    const qs = params.toString();
    window.history.replaceState(window.history.state,'', window.location.pathname + (qs ? '?' + qs : ''));
  }
  const visible = filterCatalog(products,filters);
  const fields: {key:'variety'|'origin'|'weight'|'texture'|'sweetness'; label:string; values:[string,string][]}[] = [
    {key:'variety', label:'Variety', values:products.map((p) => [filters.variety===p.variety ? p.variety : p.slug,p.name] as [string,string])},
    {key:'origin', label:'Origin', values:[...new Set(products.map((p) => p.region))].sort().map((s) => [s,s])},
    {key:'weight', label:'Pack weight', values:[...new Set(products.flatMap((p) => p.variants.map((v) => v.weightGrams)))].sort((a,b) => a-b).map((w) => [String(w),w >= 1000 ? (w/1000)+' kg' : w+' g'])},
    {key:'texture', label:'Texture', values:[...new Set(products.map((p) => p.texture))].map((s) => [s,s])},
    {key:'sweetness', label:'Sweetness', values:[['1','1 · Mild'],['2','2 · Lightly sweet'],['3','3 · Balanced'],['4','4 · Sweet'],['5','5 · Very sweet']]},
  ];
  const controls = <>{fields.map((field) => <label key={field.key}>{field.label}<select value={filters[field.key]} onChange={(e) => update({[field.key]:e.target.value})}><option value="">All</option>{field.values.map(([value,name]) => <option key={value} value={value}>{name}</option>)}</select></label>)}
    <label>Maximum pack price (₹)<input type="number" min="0" inputMode="numeric" value={filters.maxPrice} placeholder="Any price" onChange={(e) => update({maxPrice:e.target.value})}/></label>
    <label className={styles.check}><input type="checkbox" checked={filters.available} onChange={(e) => update({available:e.target.checked})}/> Available now</label>
    <button type="button" className={styles.textButton} onClick={() => update(defaultFilter)}>Reset all filters</button></>;
  return <main className={styles.catalogPage}>
    <nav className={styles.crumb} aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Shop mangoes</span></nav>
    <header className={styles.shopIntro}><p className={styles.eyebrow}>The orchard collection</p><h1>Shop <em>Mangoes.</em></h1><p>Explore India’s mango varieties by region, flavour and the way you love to eat them.</p></header>
    <div className={styles.shopTools}><label className={styles.search}><Search size={18}/><input aria-label="Search mangoes" placeholder="Search variety, region or flavour" value={filters.q} type="search" onChange={(e) => update({q:e.target.value})}/></label>
      <button type="button" className={styles.mobileFilter} onClick={() => dialog.current?.showModal()}><SlidersHorizontal size={16}/> Filters</button>
      <label className={styles.sort}>Sort by <select value={filters.sort} onChange={(e) => update({sort:e.target.value})}><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name: A to Z</option></select></label>
    </div>
    <div className={styles.shopLayout}><aside className={styles.filterPanel}><h2>Filters</h2>{controls}</aside>
      <section aria-label="Shop results"><p className={styles.results} aria-live="polite">{visible.length} {visible.length===1 ? 'variety' : 'varieties'}</p>
        {visible.length ? <div className={styles.grid}>{visible.slice(0,limit).map((p) => <ProductCard key={p.id+filters.weight} product={p} preferredWeight={Number(filters.weight)}/>)}</div> : <div className={styles.empty}><h2>{products.length ? 'No mangoes match.' : 'Between harvests.'}</h2><p>{products.length ? 'Try another variety, region or price range.' : 'Our next collection will appear here when it is available.'}</p>{products.length > 0 && <button type="button" className={styles.primary} onClick={() => update(defaultFilter)}>Clear filters</button>}</div>}
        {visible.length > limit && <button className={styles.load} type="button" onClick={() => setLimit(limit+6)}>Show more varieties</button>}
      </section>
    </div>
    <dialog ref={dialog} className={styles.filterDialog}><div className={styles.dialogTitle}><h2>Filters</h2><button type="button" onClick={() => dialog.current?.close()} aria-label="Close filters"><X size={21}/></button></div>{controls}<button className={styles.primary} onClick={() => dialog.current?.close()}>Show {visible.length} {visible.length===1 ? 'variety' : 'varieties'}</button></dialog>
  </main>;
}
