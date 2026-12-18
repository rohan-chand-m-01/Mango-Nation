"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch, type FieldError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CreditCard, LockKeyhole, Truck } from "lucide-react";
import { addressSchema, pinSchema, states } from "@/lib/commerce/validation";
import { currentAnalyticsVisit } from "@/lib/analytics/browser";
import { useBag } from "@/lib/commerce/bag";
import { useQuote, commercePost } from "@/lib/commerce/client";
import { money, type Delivery, type DeliveryAvailability, type Address, type Method } from "@/lib/commerce/types";
import { BagEmpty, Breakdown } from "./cart";
import type { z } from "zod";

type ShippingAddress = z.infer<typeof addressSchema>;
type StartResult = { id: string; complete: boolean; keyId?: string; providerOrderId?: string; amount?: number };
type RazorResult = { razorpay_payment_id: string; razorpay_signature: string };
interface RazorOptions {
  key: string; order_id: string; amount: number; currency: string; name: string;
  prefill: { name: string; contact: string; email: string }; theme: { color: string };
  handler: (result: RazorResult) => void; modal: { ondismiss: () => void };
}
declare global { interface Window { Razorpay?: new(options: RazorOptions) => { open(): void; on(event: string, cb: () => void): void } } }
let scriptPromise: Promise<void> | null = null;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
    script.onload = () => resolve(); script.onerror = () => { scriptPromise = null; script.remove(); reject(new Error("The payment window could not load. Please retry.")); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}
function requestKeys(signature: string) {
  const prior = sessionStorage.getItem("mn-checkout-attempt");
  if (prior) {
    const parsed = JSON.parse(prior);
    if (parsed.signature === signature) return { requestId: String(parsed.requestId), accessKey: String(parsed.accessKey) };
  }
  const keys = { requestId: crypto.randomUUID(), accessKey: crypto.randomUUID() };
  sessionStorage.setItem("mn-checkout-attempt", JSON.stringify({ ...keys, signature }));
  return keys;
}
async function inputFingerprint(input: unknown) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(input)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
export function CheckoutContent({ initialEmail = "" }: { initialEmail?: string }) {
  const router = useRouter(), items = useBag(s => s.items), coupon = useBag(s => s.coupon);
  const [delivery, setDelivery] = useState<Delivery>("standard"), [choice, setChoice] = useState<"prepaid" | "cod">("prepaid");
  const [decline, setDecline] = useState(false), [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [pendingId, setPendingId] = useState("");
  const { quote, error: quoteError } = useQuote(delivery, refresh);
  const { control, register, handleSubmit, formState: { errors } } = useForm<ShippingAddress>({
    resolver: zodResolver(addressSchema), defaultValues: { email: initialEmail, locality: "", pin: "" },
  });
  const pin = useWatch({ control, name: "pin" });
  const validPin = pinSchema.safeParse(pin).success;
  const [pinCheckAttempt, setPinCheckAttempt] = useState(0);
  const [pinCheck, setPinCheck] = useState<{ key: string; result?: DeliveryAvailability }>();
  const checkKey = pin + ":" + delivery + ":" + pinCheckAttempt;
  const activeCheck = pinCheck?.key === checkKey ? pinCheck : undefined;
  const coverage = activeCheck?.result;
  useEffect(() => {
    if (!validPin) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const query = new URLSearchParams({ pin, method: delivery });
        const response = await fetch("/api/commerce/delivery?" + query, { signal: controller.signal });
        if (!response.ok) throw new Error("Delivery check failed");
        const result: DeliveryAvailability = await response.json();
        if (!controller.signal.aborted) setPinCheck({ key: checkKey, result });
      } catch {
        if (!controller.signal.aborted) setPinCheck({ key: checkKey });
      }
    }, 250);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [validPin, pin, delivery, checkKey]);
  const finish = (id: string) => {
    sessionStorage.removeItem("mn-checkout-attempt");
    useBag.getState().clearCart();
    router.replace("/order/" + id);
  };
  async function place(address: Address) {
    if (!quote || busy || !coverage?.available) return;
    setBusy(true); setError(""); setPendingId("");
    const method: Method = quote.mode === "sandbox" ? "sandbox" : choice === "cod" ? "cod" : "razorpay";
    const input = { lines: items.map(({ variantId, quantity }) => ({ variantId, quantity })), coupon, delivery, method, address, expectedTotal: quote.totalPaise };
    try {
      const keys = requestKeys(await inputFingerprint(input));
      if (method === "razorpay") await loadCheckout();
      const result = await commercePost<StartResult>("order", {
        ...input, ...keys, analyticsVisit: currentAnalyticsVisit(), simulateDecline: method === "sandbox" && decline,
      });
      if (result.complete) { finish(result.id); return; }
      if (!window.Razorpay || !result.keyId || !result.providerOrderId || !result.amount) throw new Error("Payment setup could not be completed.");
      setPendingId(result.id);
      const modal = new window.Razorpay({
        key: result.keyId, order_id: result.providerOrderId, amount: result.amount, currency: "INR", name: "Mango Nation",
        prefill: { name: address.name, contact: address.phone, email: address.email }, theme: { color: "#173d29" },
        handler: async payment => {
          try {
            await commercePost("verify", { id: result.id, accessKey: keys.accessKey, paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature });
            finish(result.id);
          } catch (e) { setError(e instanceof Error ? e.message : "Confirmation is pending. View your order for its latest status."); setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); setError("Payment window closed. You can retry this order."); } },
      });
      modal.on("payment.failed", () => { setError("Payment failed. Retry in the payment window or close it to return to checkout."); });
      modal.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout is unavailable. Please try again."); setBusy(false);
      if (e instanceof Error && "status" in e && [409,410].includes(Number(e.status))) {
        if (e.status === 410) sessionStorage.removeItem("mn-checkout-attempt");
        setRefresh(n => n + 1);
      }
    }
  }
  const field = (name: Exclude<keyof ShippingAddress, "state">, label: string, autoComplete: string, options: { type?: string; wide?: boolean; inputMode?: "numeric" | "tel"; maxLength?: number } = {}) => {
    const issue: FieldError | undefined = errors[name];
    return <div className={options.wide ? "mn-field mn-field-wide" : "mn-field"}>
      <label htmlFor={"shipping-" + name}>{label}</label>
      <input {...register(name)} id={"shipping-" + name} autoComplete={autoComplete} type={options.type || "text"} inputMode={options.inputMode}
        maxLength={options.maxLength} aria-invalid={!!issue} aria-describedby={issue ? "error-" + name : name === "pin" ? "delivery-feedback" : undefined} required={name !== "locality"}/>
      {issue && <span id={"error-" + name} className="mn-form-error">{issue.message}</span>}
    </div>;
  };
  return <div className="mn-commerce-page mn-checkout">
    <Link href="/cart" className="mn-back"><ArrowLeft size={15}/> Back to bag</Link>
    <div className="mn-commerce-title"><h1>Checkout<span>.</span></h1></div>
    {!items.length ? <BagEmpty/> : <form noValidate onSubmit={handleSubmit(place)} className="mn-cart-grid">
      <div className="mn-checkout-sections">
        <section><h2>Contact details</h2><div className="mn-fields">
          {field("name","Full name","name",{wide:true})}
          {field("email","Email address","email",{type:"email"})}
          {field("phone","Mobile number","tel-national",{inputMode:"tel",maxLength:14})}
        </div></section>
        <section><h2>Delivery address</h2><div className="mn-fields">
          {field("address","House, building and street","address-line1",{wide:true})}
          {field("locality","Locality or landmark (optional)","address-line2",{wide:true})}
          {field("city","City or town","address-level2")}
          <div className="mn-field"><label htmlFor="shipping-state">State or union territory</label><select {...register("state")} id="shipping-state" autoComplete="address-level1" required aria-invalid={!!errors.state} aria-describedby={errors.state ? "error-state" : undefined} defaultValue="">
            <option value="" disabled>Select state</option>{states.map(state => <option key={state}>{state}</option>)}</select>
            {errors.state && <span id="error-state" className="mn-form-error">{errors.state.message}</span>}</div>
          {field("pin","PIN code","postal-code",{inputMode:"numeric",maxLength:6})}
          <div className="mn-field"><label htmlFor="shipping-country">Country</label><input id="shipping-country" value="India" readOnly autoComplete="country-name"/></div>
          <div className="mn-field mn-field-wide">
            <p id="delivery-feedback" role="status" className={activeCheck && !coverage?.available ? "mn-form-error" : "mn-muted"}>
              {!validPin ? "Enter your PIN code to check delivery." : coverage?.message ??
                (activeCheck ? "Delivery could not be checked." : "Checking delivery…")}
            </p>
            {activeCheck && !coverage && <button className="mn-text-link" type="button" onClick={() => setPinCheckAttempt(attempt => attempt + 1)}>Check delivery again</button>}
          </div>
        </div></section>
        <fieldset><legend>Delivery method</legend>
          <label className="mn-option"><input type="radio" name="delivery" checked={delivery==="standard"} onChange={() => setDelivery("standard")}/><Truck size={18}/> Standard delivery</label>
          {(quote?.settings.expressEnabled || delivery==="express") && <label className="mn-option"><input type="radio" name="delivery" checked={delivery==="express"} onChange={() => setDelivery("express")}/> Express delivery</label>}
        </fieldset>
        {quote && <fieldset><legend>Payment</legend>
          {quote.mode === "sandbox" ? <div className="mn-sandbox"><strong>Sandbox checkout</strong><p>This is a test order. No money will be charged or fruit shipped.</p>
            <label htmlFor="sandbox-result">Test payment result</label>
            <select id="sandbox-result" value={decline ? "decline" : "success"} onChange={e => setDecline(e.target.value === "decline")}><option value="success">Successful payment</option><option value="decline">Declined payment</option></select>
          </div> : <>
            <label className="mn-option"><input type="radio" checked={choice==="prepaid"} name="paymentMethod" onChange={() => setChoice("prepaid")}/><CreditCard size={18}/> UPI, cards and netbanking</label>
            {quote.settings.codEnabled && <label className="mn-option"><input type="radio" checked={choice==="cod"} name="paymentMethod" onChange={() => setChoice("cod")}/> Cash on delivery</label>}
          </>}
        </fieldset>}
      </div>
      <aside className="mn-summary"><h2>Your order</h2>
        <ul className="mn-summary-items">{(quote?.lines ?? items).map(item => <li key={item.variantId}>
          <div className="mn-summary-photo"><Image src={item.image} alt="" fill sizes="64px"/></div>
          <div><strong>{item.name}</strong><small>{item.weight} × {item.quantity}</small></div>
          <span>{money(Math.round(item.price*100)*item.quantity)}</span>
        </li>)}</ul>
        {quote ? <Breakdown quote={quote}/> : <p role="status" className={quoteError ? "mn-form-error" : "mn-muted"}>{quoteError || "Checking your order…"}</p>}
        {quoteError && <Link className="mn-text-link" href="/cart">Review your bag</Link>}
        <button type="submit" disabled={!quote || busy || !coverage?.available} className="mn-primary mn-wide">{busy ? "Processing…" : quote?.mode === "sandbox" ? "Place test order" : choice==="cod" ? "Place order" : "Pay " + (quote ? money(quote.totalPaise) : "") } <ArrowRight size={17}/></button>
        {error && <p className="mn-form-error" role="alert">{error}</p>}
        {pendingId && <Link className="mn-text-link" href={"/order/" + pendingId}>View order status</Link>}
        {quote?.mode === "razorpay" && choice === "prepaid" && <p className="mn-payment-note"><LockKeyhole size={13}/> Payments secured by Razorpay</p>}
      </aside>
    </form>}
  </div>;
}
