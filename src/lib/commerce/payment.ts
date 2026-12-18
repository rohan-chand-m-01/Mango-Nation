import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { isAdminOnly } from "@/lib/operations/access";
import { getIdentity } from "@/lib/operations/auth";
import { canDeliver, CheckoutError } from "./pricing";
import { mode, quoteCart, requireDb } from "./server";
import { createDemo, demoReceipt, existingDemo, fingerprint, keyHash } from "./sandbox";
import type { Receipt } from "./types";
import type { OrderRequest } from "./validation";

export function verifySignature(input: string, signature: string, secret: string) {
  return /^[a-f\d]{64}$/i.test(signature) && timingSafeEqual(createHmac("sha256", secret).update(input).digest(), Buffer.from(signature, "hex"));
}
async function razor(path: string, body?: object) {
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: "Basic " + Buffer.from(process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new CheckoutError("The payment provider is unavailable. You can safely retry.", 502);
  return response.json() as Promise<unknown>;
}
const providerOrder = z.object({ id: z.string().regex(/^order_[A-Za-z0-9]+$/), receipt: z.string(), amount: z.number().int(), currency: z.literal("INR") });
const paymentSchema = z.object({ id: z.string().regex(/^pay_[A-Za-z0-9]+$/), order_id: z.string(), currency: z.literal("INR"), amount: z.number().int().positive(), status: z.string() });
const refundSchema = z.object({
  id: z.string().regex(/^rfnd_[A-Za-z0-9]+$/),
  payment_id: paymentSchema.shape.id,
  amount: paymentSchema.shape.amount,
  currency: z.literal("INR"),
  status: z.enum(["pending", "processed", "failed"]),
});
const paymentEventSchema = z.object({ payment: z.object({ entity: paymentSchema.extend({ order_id: z.string().nullable() }) }) });
const refundEventSchema = paymentEventSchema.extend({
  payment: z.object({ entity: paymentEventSchema.shape.payment.shape.entity.extend({ captured: z.boolean() }) }),
  refund: z.object({ entity: refundSchema }),
});
async function providerId(id: string, amount: number) {
  let order;
  try {
    order = providerOrder.parse(await razor("orders", { amount, currency: "INR", receipt: id }));
  } catch {
    // A timeout may follow successful creation. Razorpay receipts uniquely identify retries.
    const found = z.object({ items: z.array(providerOrder) }).parse(await razor("orders?receipt=" + encodeURIComponent(id)));
    order = found.items.find(candidate => candidate.receipt === id);
  }
  if (!order || order.amount !== amount || order.receipt !== id) throw new CheckoutError("Payment setup could not be confirmed. Please retry.", 502);
  const { error } = await requireDb().from("orders").update({ provider_order_id: order.id }).eq("id", id);
  if (error) throw new CheckoutError("Payment setup is pending. Please retry.", 503);
  return order.id;
}
async function reserve(input: OrderRequest, userId: string | null) {
  const db = requireDb();
  const cleanup = await db.rpc("expire_commerce_orders");
  if (cleanup.error) throw new CheckoutError("Inventory is temporarily unavailable.", 503);
  const { data: id, error } = await db.rpc("reserve_commerce_order", {
    p_request: input.requestId, p_hash: keyHash(input.accessKey), p_fingerprint: fingerprint(input), p_user: userId,
    p_address: input.address, p_lines: input.lines, p_delivery: input.delivery, p_method: input.method,
    p_coupon: input.coupon, p_expected: input.expectedTotal,
  });
  if (error) {
    const messages: Record<string, string> = {
      checkout_changed: "This checkout has changed. Refresh your order summary.",
      cod_unavailable: "Cash on delivery is unavailable.", express_unavailable: "Express delivery is unavailable.",
      pin_unavailable: "We do not deliver to that PIN code.", stock_changed: "Stock has changed. Please review your bag.",
      coupon_unavailable: "This discount code is no longer available.", total_changed: "Prices have changed. Please review your order summary.",
    };
    throw new CheckoutError(messages[error.message] || "The order could not be reserved. Please retry.", messages[error.message] ? 409 : 503);
  }
  const { data: order, error: findError } = await db.from("orders").select("id,payment_method,status,provider_order_id,total_paise").eq("id", id).single();
  if (findError || !order) throw new CheckoutError("Your reservation is pending. Please retry.", 503);
  return order;
}
async function authorizeReceipt(id: string, key: string) {
  (await cookies()).set("mn-order-" + id, key, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/order/" + id, maxAge: 60 * 60 * 24 * 30 });
}
export async function startOrder(input: OrderRequest) {
  const user = await getIdentity();
  if (isAdminOnly(user?.roles)) throw new CheckoutError("Checkout is unavailable for administrator accounts.", 403);
  const userId = user?.id ?? null;
  const live = mode() === "razorpay";
  if ((!live && input.method !== "sandbox") || (live && input.method === "sandbox")) throw new CheckoutError("That payment method is unavailable.");
  if (!live) {
    let order = existingDemo(input, userId);
    if (!order) {
      const { quote, catalogStock } = await quoteCart(input);
      if (!canDeliver(input.address.pin, quote.settings)) throw new CheckoutError("We do not deliver to that PIN code.");
      if (quote.totalPaise !== input.expectedTotal) throw new CheckoutError("Prices changed. Please refresh the summary.", 409);
      order = createDemo(input, userId, quote, catalogStock);
    }
    await authorizeReceipt(order.id, input.accessKey);
    return { id: order.id, complete: true };
  }
  const order = await reserve(input, userId);
  if (["expired", "cancelled"].includes(order.status)) throw new CheckoutError("Your reservation expired. Review your bag and start a new checkout.", 410);
  await authorizeReceipt(order.id, input.accessKey);
  if (order.status !== "awaiting_payment") return { id: order.id, complete: true };
  const providerOrderId = order.provider_order_id || await providerId(order.id, order.total_paise);
  return { id: order.id, providerOrderId, keyId: process.env.RAZORPAY_KEY_ID, amount: order.total_paise, complete: false };
}
async function recordCapture(payment: z.infer<typeof paymentSchema>) {
  if (payment.status !== "captured") throw new CheckoutError("Your payment is awaiting confirmation. Check your order again shortly.", 202);
  const { data, error } = await requireDb().rpc("capture_commerce_payment", {
    p_provider_order: payment.order_id, p_payment: payment.id, p_amount: payment.amount,
  });
  if (error) throw new CheckoutError("Payment confirmation is pending. Check your order shortly.", 503);
  return String(data);
}
export const verifySchema = z.object({ id: z.uuid(), accessKey: z.uuid(), paymentId: z.string().regex(/^pay_[A-Za-z0-9]{1,80}$/), signature: z.string().length(64) });
export async function verifyCallback(input: z.infer<typeof verifySchema>) {
  if (mode() !== "razorpay") throw new CheckoutError("Payments are unavailable.", 404);
  const { data: order } = await requireDb().from("orders").select("provider_order_id").eq("id", input.id).eq("access_hash", keyHash(input.accessKey)).maybeSingle();
  if (!order?.provider_order_id || !verifySignature(order.provider_order_id + "|" + input.paymentId, input.signature, process.env.RAZORPAY_KEY_SECRET!)) throw new CheckoutError("Payment verification failed.", 400);
  const payment = paymentSchema.parse(await razor("payments/" + input.paymentId));
  if (payment.order_id !== order.provider_order_id || payment.id !== input.paymentId) throw new CheckoutError("Payment verification failed.");
  if (payment.status === "authorized") return { pending: true, id: input.id };
  return { id: await recordCapture(payment), pending: false };
}
export async function receiveWebhook(request: Request) {
  if (mode() !== "razorpay") throw new CheckoutError("Payments are unavailable.", 404);
  const body = await request.text();
  if (body.length > 1048576) throw new CheckoutError("Payload too large.", 413);
  if (!verifySignature(body, request.headers.get("x-razorpay-signature") || "", process.env.RAZORPAY_WEBHOOK_SECRET!))
    throw new CheckoutError("Invalid signature.", 400);
  const event = z.object({ event: z.string(), payload: z.unknown() }).parse(JSON.parse(body));
  const isCapture = event.event === "payment.captured" || event.event === "order.paid";
  const isRefund = ["refund.created", "refund.processed", "refund.failed"].includes(event.event);
  if (!isCapture && !isRefund && event.event !== "payment.failed") return { received: true };

  const eventId = z.string().trim().min(1).max(200).parse(request.headers.get("x-razorpay-event-id"));
  const { payment: { entity: payment } } = paymentEventSchema.parse(event.payload);
  if (!payment.order_id) return { received: true };
  if (isCapture && payment.status !== "captured") throw new CheckoutError("Payment capture is pending.", 503);

  let refund: z.infer<typeof refundSchema> | undefined;
  if (isRefund) {
    const payload = refundEventSchema.parse(event.payload);
    if (!payload.payment.entity.captured) return { received: true };
    refund = payload.refund.entity;
    if (refund.payment_id !== payment.id) throw new CheckoutError("Refund and payment do not match.", 400);
  }

  const { error } = await requireDb().rpc("apply_razorpay_webhook", {
    p_event_id: eventId, p_event_type: event.event, p_provider_order: payment.order_id,
    p_payment: payment.id, p_amount: refund?.amount ?? payment.amount,
    p_refund_id: refund?.id ?? null, p_refund_status: refund?.status ?? null,
  });
  if (error) {
    console.error("Razorpay webhook could not be reconciled", { event: event.event, code: error.code });
    throw new CheckoutError("Payment reconciliation is pending.", 503);
  }
  return { received: true };
}
export async function receiptForViewer(id: string): Promise<Receipt | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const userId = (await getIdentity())?.id || null;
  const key = (await cookies()).get("mn-order-" + id)?.value || "";
  if (!key && !userId) return null;
  if (mode() === "sandbox") return demoReceipt(id, key, userId);
  const { data, error } = await requireDb().from("orders").select("id,user_id,access_hash,created_at,status,payment_method,total_paise,shipping_paise,discount_paise,order_items(product_name,weight,quantity,unit_price_paise)").eq("id", id).maybeSingle();
  if (error) throw new CheckoutError("Order details are temporarily unavailable.", 503);
  if (!data || (data.access_hash !== keyHash(key) && !(userId && userId === data.user_id))) return null;
  return { id: data.id, created_at: data.created_at, status: data.status, payment_method: data.payment_method, total_paise: data.total_paise, shipping_paise: data.shipping_paise, discount_paise: data.discount_paise, order_items: data.order_items };
}
