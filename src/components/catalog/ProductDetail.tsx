'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Heart, MapPin, Minus, Plus, ShoppingBag, X, ZoomIn } from 'lucide-react';
import type { Product, ProductReview } from '@/lib/catalog/types';
import { firstVariant } from '@/lib/catalog/query';
import { useBag } from '@/lib/commerce/bag';
import { bagLine, ProductCard } from './ProductCard';
import { VariantPrice } from './VariantPrice';
import styles from './catalog.module.css';

function ProductGallery({product}: {product: Product}) {
  const [active,setActive] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const src = product.images[active];
  return <div className={styles.gallery}>
    <button type="button" className={styles.galleryMain} aria-label={'Enlarge photograph of '+product.name} disabled={!src} onClick={() => modal.current?.showModal()}>
      {src && <Image src={src} fill priority sizes="(max-width:850px) 94vw, 52vw" alt={product.name+' mangoes, photograph '+(active+1)} unoptimized={src.startsWith('https://')}/>}
      {src && <span className={styles.zoomIcon}><ZoomIn size={18}/></span>}
    </button>
    {product.images.length > 1 && <div className={styles.thumbs}>{product.images.map((u,i) => <button type="button" key={u} aria-label={'View photograph '+(i+1)} aria-pressed={active===i} onClick={() => setActive(i)}><Image src={u} alt="" width={70} height={70} unoptimized={u.startsWith('https://')}/></button>)}</div>}
    <dialog className={styles.zoomDialog} ref={modal} aria-label={'Enlarged '+product.name+' photograph'}><button type="button" className={styles.zoomClose} onClick={() => modal.current?.close()} aria-label="Close photograph"><X size={22}/></button>{src && <Image src={src} alt={'Detail of '+product.name+' mangoes'} width={1400} height={1100} unoptimized={src.startsWith('https://')}/>}</dialog>
  </div>;
}

function DeliveryCheck() {
  const [pin,setPin] = useState('');
  const [result,setResult] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  return <form className={styles.delivery} onSubmit={async (event) => {
    event.preventDefault();
    pending.current?.abort();
    const request = new AbortController();pending.current = request;
    if (!/^[1-9]\d{5}$/.test(pin)) {setResult('Enter a valid six-digit Indian PIN code.');return;}
    setBusy(true);setResult('');
    try {
      const response = await fetch('/api/commerce/delivery?pin='+encodeURIComponent(pin),{signal:request.signal});
      const data: {message?:string} = await response.json();
      if (!request.signal.aborted) setResult(data.message || 'Delivery could not be checked. Please try again.');
    } catch {if (!request.signal.aborted) setResult('Delivery could not be checked. Please try again.');}
    finally {if (!request.signal.aborted) setBusy(false);}
  }}><label htmlFor="delivery-pin"><MapPin size={17}/> Delivery to your doorstep</label>
    <div><input id="delivery-pin" inputMode="numeric" maxLength={6} autoComplete="postal-code" pattern="[1-9][0-9]{5}" placeholder="Enter your PIN code" required value={pin} onChange={(e) => {pending.current?.abort();setBusy(false);setPin(e.target.value);setResult('');}}/><button type="submit" disabled={busy}>{busy ? 'Checking…' : 'Check'}</button></div>
    {result && <p role="status">{result}</p>}
  </form>;
}

export function ProductDetail({product, related, reviews}: {product: Product; related: Product[]; reviews: ProductReview[]}) {
  const [id,setId] = useState(firstVariant(product)?.id ?? '');
  const [qty,setQty] = useState(1);
  const v = product.variants.find((item) => item.id === id);
  const add = useBag((s) => s.add);
  const saved = useBag((s) => s.wishlist.includes(product.slug));
  const toggle = useBag((s) => s.toggleWishlist);
  const router = useRouter();
  const available = (v?.stock ?? 0) > 0;
  return <main className={styles.catalogPage}>
    <nav className={styles.crumb} aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/shop">Shop mangoes</Link><span>/</span><span aria-current="page">{product.name}</span></nav>
    <div className={styles.detail}>
      <ProductGallery product={product}/>
      <section className={styles.detailInfo}><p className={styles.eyebrow}>{product.origin} · {product.region}</p><h1>{product.name}</h1><p className={styles.detailFlavor}>{product.flavor}</p><p className={styles.description}>{product.description}</p>
        <div className={styles.priceLine}><VariantPrice variant={v}/><span aria-live="polite">{available ? <><Check size={14}/> Available</> : 'Currently unavailable'}</span></div>
        <fieldset className={styles.pack}><legend>Choose a pack</legend>{product.variants.map((item) => <label key={item.id}><input type="radio" name="pack" checked={item.id===id} onChange={() => {setId(item.id);setQty(1);}}/><span>{item.label}</span></label>)}</fieldset>
        <div className={styles.purchase}><div className={styles.quantity}><button type="button" disabled={qty<=1} onClick={() => setQty(qty-1)} aria-label="Decrease quantity"><Minus size={15}/></button><span aria-label="Quantity" aria-live="polite">{qty}</span><button type="button" disabled={!v || qty >= Math.min(99,v.stock)} aria-label="Increase quantity" onClick={() => setQty(qty+1)}><Plus size={15}/></button></div>
          <button type="button" className={styles.primary} disabled={!available} onClick={() => v && add(bagLine(product,v),qty)}><ShoppingBag size={18}/> Add to bag</button>
          <button type="button" className={styles.wish} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={saved} onClick={() => toggle(product.slug)}><Heart size={18} fill={saved ? 'currentColor' : 'none'}/></button>
        </div>
        <button className={styles.buy} type="button" disabled={!available} onClick={() => {if(v) {add(bagLine(product,v),qty,false);router.push('/checkout');}}}>Buy now <ArrowRight size={15}/></button>
        <DeliveryCheck/>
      </section>
    </div>
    <section className={styles.notes}><div><p className={styles.eyebrow}>The tasting notes</p><h2>Inside the fruit.</h2></div><dl>
      {[['Variety',product.variety],['Sweetness',product.sweetness+' / 5'],['Tanginess',product.tanginess+' / 5'],['Texture',product.texture+' · '+product.fiber],['Best enjoyed',product.uses.join(', ')],['Typical harvest',product.seasonMonths.map((m) => new Date(Date.UTC(2025,m-1,1)).toLocaleString('en-IN',{month:'short',timeZone:'UTC'})).join(', ') || 'Ask us']].map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
    </dl></section>
    <section className={styles.care}><div><h2>Ripening at home</h2><p>{product.ripening}</p></div><div><h2>Storing your mangoes</h2><p>{product.storage}</p></div></section>
    {reviews.length>0 && <section className={styles.related}><h2>Customer reviews</h2>{reviews.map((r) => <article className={styles.review} key={r.id}><strong>{r.rating} / 5</strong><p>{r.body}</p><time dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString('en-IN',{year:'numeric',month:'long',day:'numeric',timeZone:'Asia/Kolkata'})}</time></article>)}</section>}
    {related.length>0 && <section className={styles.related}><p className={styles.eyebrow}>From the collection</p><h2>More to savour.</h2><div className={styles.relatedGrid}>{related.map((p) => <ProductCard product={p} key={p.id}/>)}</div></section>}
  </main>;
}
