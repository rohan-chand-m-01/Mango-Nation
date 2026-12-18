"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { useBag } from "@/lib/commerce/bag";
import { commercePost, useQuote } from "@/lib/commerce/client";
import { money, type CartItem, type Quote } from "@/lib/commerce/types";
import { BagSync } from "./bag-sync";
import "./commerce.css";

export function BagButton({ className = "" }: { className?: string }) {
  const count = useBag(s => s.items.reduce((total, line) => total + line.quantity, 0));
  return <button type="button" className={`mn-bag-button ${className}`} aria-label={`Shopping bag, ${count} items`} aria-haspopup="dialog" onClick={() => useBag.getState().setOpen(true)}>
    <ShoppingBag size={20} strokeWidth={1.65}/><span className="mn-bag-count" aria-hidden="true">{count}</span>
  </button>;
}
function ItemRow({ item }: { item: CartItem }) {
  const change = useBag(s => s.change), remove = useBag(s => s.remove);
  const close = () => useBag.getState().setOpen(false);
  return <li className="mn-bag-row">
    <Link href={"/shop/" + item.productSlug} className="mn-bag-photo" onClick={close} aria-label={`View ${item.name}`}>
      <Image src={item.image} alt="" fill sizes="105px" />
    </Link>
    <div className="mn-bag-detail">
      <Link href={"/shop/" + item.productSlug} className="mn-item-name" onClick={close}>{item.name}</Link>
      <span className="mn-muted">{item.weight}</span>
      <div className="mn-stepper" role="group" aria-label={`Quantity of ${item.name}`}>
        <button type="button" aria-label={`Decrease ${item.name} quantity`} disabled={item.quantity <= 1} onClick={() => change(item.variantId, item.quantity - 1)}><Minus size={14}/></button>
        <span aria-live="polite" key={item.quantity}>{item.quantity}</span>
        <button type="button" aria-label={`Increase ${item.name} quantity`} disabled={item.quantity >= Math.min(item.available, 99)} onClick={() => change(item.variantId, item.quantity + 1)}><Plus size={14}/></button>
      </div>
    </div>
    <div className="mn-row-end">
      <strong>{money(Math.round(item.price * 100) * item.quantity)}</strong>
      <button type="button" className="mn-remove" aria-label={`Remove ${item.name} ${item.weight}`} onClick={() => remove(item.variantId)}><Trash2 size={16}/></button>
    </div>
  </li>;
}
export function BagEmpty({ onContinue }: { onContinue?: () => void }) {
  return <div className="mn-empty">
    <div className="mn-empty-mark"><ShoppingBag size={35} strokeWidth={1.3}/></div>
    <h2>Your bag is empty.</h2>
    <p>Find a mango you love and add it to your bag.</p>
    <Link className="mn-primary" href="/shop" onClick={onContinue}>Explore mangoes <ArrowRight size={17}/></Link>
  </div>;
}
export function CartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const open = useBag(s => s.isOpen), items = useBag(s => s.items);
  const close = () => useBag.getState().setOpen(false);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!open) { dialog.close(); return; }
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; dialog.close(); trigger?.focus(); };
  }, [open]);
  return <><BagSync/><dialog ref={ref} className="mn-cart-drawer" aria-labelledby="mn-drawer-title"
    onCancel={close} onClick={e => { if (e.target === ref.current && e.clientX < (ref.current?.getBoundingClientRect().left ?? 0)) close(); }}>
    <div className="mn-drawer-body">
      <header className="mn-drawer-heading"><h2 id="mn-drawer-title">Your bag<span>.</span></h2><button type="button" className="mn-icon-btn" onClick={close} aria-label="Close shopping bag"><X size={22}/></button></header>
      {items.length ? <>
        <ul className="mn-bag-list">{items.map(item => <ItemRow item={item} key={item.variantId}/>)}</ul>
        <div className="mn-drawer-bottom">
          <div className="mn-total-row"><span>Subtotal</span><strong>{money(items.reduce((s, i) => s + Math.round(i.price * 100) * i.quantity, 0))}</strong></div>
          <p className="mn-muted">Shipping and discounts are calculated at checkout.</p>
          <Link href="/checkout" className="mn-primary mn-wide" onClick={close}>Checkout <ArrowRight size={17}/></Link>
          <Link href="/cart" className="mn-text-link mn-center" onClick={close}>View full bag</Link>
        </div>
      </> : <BagEmpty onContinue={close}/>}
    </div>
  </dialog></>;
}
export function Breakdown({ quote }: { quote: Quote }) {
  return <dl className="mn-breakdown">
    <div><dt>Subtotal</dt><dd>{money(quote.subtotalPaise)}</dd></div>
    <div><dt>Delivery</dt><dd>{quote.shippingPaise ? money(quote.shippingPaise) : "Free"}</dd></div>
    {quote.discountPaise > 0 && <div><dt>Discount</dt><dd>−{money(quote.discountPaise)}</dd></div>}
    <div className="mn-breakdown-total"><dt>Total</dt><dd>{money(quote.totalPaise)}</dd></div>
  </dl>;
}
function Coupon() {
  const coupon = useBag(s => s.coupon), items = useBag(s => s.items), setCoupon = useBag(s => s.setCoupon);
  const [value, setValue] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  if (coupon) return <div className="mn-coupon-applied"><Tag size={15}/>{coupon}<button type="button" onClick={() => setCoupon("")}>Remove</button></div>;
  return <form className="mn-coupon" onSubmit={async e => {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const code = value.trim().toUpperCase();
      await commercePost("quote", { lines: items.map(({ variantId, quantity }) => ({ variantId, quantity })), coupon: code, delivery: "standard" });
      setCoupon(code); setValue("");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to apply code."); }
    finally { setBusy(false); }
  }}>
    <label htmlFor="discount-code"><Tag size={14}/> Discount code</label>
    <div><input id="discount-code" value={value} maxLength={32} placeholder="Enter code" onChange={e => setValue(e.target.value)}/><button type="submit" disabled={!value.trim() || busy}>{busy ? "Applying…" : "Apply"}</button></div>
    {error && <p className="mn-form-error" role="alert">{error}</p>}
  </form>;
}
export function CartPageContent() {
  const items = useBag(s => s.items), { quote, error } = useQuote("standard");
  return <div className="mn-commerce-page">
    <nav className="mn-crumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Shopping bag</span></nav>
    <div className="mn-commerce-title"><h1>Your shopping bag<span>.</span></h1>
      <Link className="mn-text-link" href="/shop"><ArrowLeft size={15}/> Continue shopping</Link></div>
    {items.length ? <div className="mn-cart-grid">
      <section aria-label="Bag items"><ul className="mn-bag-list">{(quote?.lines ?? items).map(item => <ItemRow key={item.variantId} item={item}/>)}</ul></section>
      <aside className="mn-summary"><h2>Order summary</h2><Coupon/>
        {quote ? <Breakdown quote={quote}/> : <p role="status" className={error ? "mn-form-error" : "mn-muted"}>{error || "Checking your bag…"}</p>}
        {quote && <Link className="mn-primary mn-wide" href="/checkout">Continue to checkout <ArrowRight size={17}/></Link>}
      </aside>
    </div> : <BagEmpty/>}
  </div>;
}
