import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { receiptForViewer } from "@/lib/commerce/payment";
import { money, deliveryWindowText } from "@/lib/commerce/types";
import { ShipmentTimeline } from "@/components/commerce/ShipmentTimeline";
import "@/components/commerce/commerce.css";
export const metadata: Metadata = { title: "Order details", robots: { index: false, follow: false } };
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, receipt = await receiptForViewer(id);
  if (!receipt) notFound();
  const sandbox = receipt.payment_method === "sandbox";
  const confirmed = ["confirmed","packed","shipped","delivered"].includes(receipt.status);
  const heading = sandbox ? "Test order confirmed" : confirmed ? "Order confirmed" : "Order status";
  return <div className="mn-commerce-page mn-receipt">
    <div className="mn-receipt-mark">{confirmed ? <Check size={28}/> : <Clock3 size={28}/>}</div>
    <h1>{heading}<span>.</span></h1>
    <p>{sandbox ? "Your sandbox checkout is complete. No payment was taken and this order will not be shipped." : receipt.status === "awaiting_payment" ? "We’re waiting for payment confirmation. Refresh this page for the latest status." : receipt.status === "payment_review" ? "Your payment has been recorded and the order requires a fulfilment review." : "Your latest order details appear below."}</p>
    <section className="mn-receipt-panel"><h2>Order details</h2><dl className="mn-breakdown">
      <div><dt>Order reference</dt><dd>{id.slice(0,8).toUpperCase()}</dd></div>
      <div><dt>Placed on</dt><dd>{new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(receipt.created_at))}</dd></div>
      <div><dt>Status</dt><dd className="mn-capitalize">{receipt.status.replaceAll("_"," ")}</dd></div>
      {receipt.delivery_min_days != null && receipt.delivery_max_days != null && <div>
        <dt>Original delivery estimate</dt><dd>{deliveryWindowText({ minDays: receipt.delivery_min_days, maxDays: receipt.delivery_max_days })} from order placement</dd>
      </div>}
      <div><dt>Payment</dt><dd>{sandbox ? "Simulated payment" : receipt.payment_method==="cod" ? "Cash on delivery" : "Razorpay"}</dd></div>
    </dl><ul className="mn-receipt-lines">{receipt.order_items.map((line, index) => <li key={index}><div><strong>{line.product_name}</strong><small>{line.weight} × {line.quantity}</small></div><span>{money(line.quantity*line.unit_price_paise)}</span></li>)}</ul>
      <dl className="mn-breakdown"><div><dt>Delivery</dt><dd>{receipt.shipping_paise ? money(receipt.shipping_paise) : "Free"}</dd></div>
      {receipt.discount_paise>0 && <div><dt>Discount</dt><dd>−{money(receipt.discount_paise)}</dd></div>}
      <div className="mn-breakdown-total"><dt>Total</dt><dd>{money(receipt.total_paise)}</dd></div></dl>
    </section>
    {!sandbox && <section className="mn-receipt-panel"><h2>Delivery tracking</h2>
      <ol className="mn-receipt-lines"><ShipmentTimeline placedAt={receipt.created_at} events={receipt.shipments}/></ol>
    </section>}
    <Link className="mn-primary" href="/shop">Continue shopping <ArrowRight size={16}/></Link>
  </div>;
}
