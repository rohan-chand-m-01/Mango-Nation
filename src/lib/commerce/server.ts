import "server-only";
import { isSameOrigin } from "@/lib/origin";
import { z } from "zod";
import { getBaseProducts } from "@/lib/catalog/data";
import { serviceClient } from "@/lib/operations/auth";
import { canDeliver, checkOrderWeight, defaultDelivery, CheckoutError, totals } from "./pricing";
import { keyHash, localLimit, sandboxSold } from "./sandbox";
import { deliveryWindowText, type Delivery, type DeliveryAvailability, type DeliverySettings, type Quote } from "./types";
import type { quoteSchema } from "./validation";

export function mode(): Quote["mode"] {
  const value = process.env.COMMERCE_MODE || "sandbox";
  if (value !== "sandbox" && value !== "razorpay") throw new CheckoutError("Checkout configuration is incomplete.", 503);
  if (value === "razorpay" && (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET || !process.env.RAZORPAY_WEBHOOK_SECRET || !adminDb()))
    throw new CheckoutError("Payments are temporarily unavailable.", 503);
  return value;
}
export const adminDb = serviceClient;
export function requireDb() {
  const client = adminDb();
  if (!client) throw new CheckoutError("The order service is unavailable.", 503);
  return client;
}
const paise = z.number().int().nonnegative().max(10000000);
const settingsSchema = z.object({
  indiaWideEstimates: z.boolean(), pickupPin: z.union([z.literal(""), z.string().regex(/^[1-9]\d{5}$/)]),
  pickupPins: z.array(z.string().regex(/^[1-9][0-9]{5}$/)).max(20),
  standardPaise: paise, expressPaise: paise, freeAbovePaise: paise,
  expressEnabled: z.boolean(), codEnabled: z.boolean(),
  pinPrefixes: z.array(z.string().regex(/^[1-9]\d{0,5}$/)).max(5000),
}).partial();
export async function deliverySettings(): Promise<DeliverySettings> {
  const client = adminDb();
  if (!client) return defaultDelivery;
  const { data, error } = await client.from("site_settings").select("value").eq("key", "delivery").maybeSingle();
  const parsed = settingsSchema.safeParse(data?.value ?? {});
  if (error || !parsed.success) throw new CheckoutError("Delivery settings are temporarily unavailable.", 503);
  return { ...defaultDelivery, ...parsed.data };
}

export async function checkDelivery(pin: string, delivery: Delivery, settings?: DeliverySettings): Promise<DeliveryAvailability> {
  const config = settings ?? await deliverySettings();
  const unavailable = { available: false, message: "This delivery option is unavailable for this PIN code." };
  if (!canDeliver(pin, config) || (delivery === "express" && !config.expressEnabled)) return unavailable;

  const client = adminDb();
  if (!client) {
    if (mode() === "sandbox") return { available: true, message: "This PIN code is accepted for sandbox orders." };
    throw new CheckoutError("Delivery is temporarily unavailable.", 503);
  }
  const { data, error } = await client.rpc("estimate_india_delivery", { p_pin: pin, p_delivery: delivery });
  if (error) throw new CheckoutError("Delivery is temporarily unavailable.", 503);
  if (!data?.length) return unavailable;

  const estimate = deliveryWindowText({ minDays: data[0].min_days, maxDays: data[0].max_days });
  return { available: true, message: "Estimated delivery from order placement · " + estimate
    + (config.indiaWideEstimates ? " · Availability subject to confirmation" : "") };
}
export async function quoteCart(input: z.infer<typeof quoteSchema>) {
  const paymentMode = mode();
  const [products, settings] = await Promise.all([getBaseProducts(), deliverySettings()]);
  const catalogStock = new Map<string, number>();
  let weightGrams = 0;
  const variants = products.flatMap(p => p.variants.map(v => ({ p, v })));
  const lines = input.lines.map(line => {
    const match = variants.find(({ v }) => v.id === line.variantId);
    if (!match) throw new CheckoutError("A variety in your bag is unavailable. Remove it to continue.", 409);
    const { p, v } = match;
    weightGrams += v.weightGrams * line.quantity;
    catalogStock.set(v.id, v.stock);
    return {
      variantId: v.id, productSlug: p.slug, name: p.name, image: p.image, weight: v.label,
      price: v.pricePaise / 100, quantity: line.quantity,
      available: Math.max(0, v.stock - (paymentMode === "sandbox" ? sandboxSold(v.id) : 0)),
    };
  });
  checkOrderWeight(weightGrams);
  let percent = 0;
  if (input.coupon) {
    const client = adminDb();
    const response = client ? await client.from("coupons").select("percent_off,min_subtotal_paise,expires_at,active").eq("code", input.coupon).maybeSingle() : null;
    if (response?.error) throw new CheckoutError("Discount codes are temporarily unavailable.", 503);
    const coupon = response?.data;
    const subtotal = lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0);
    if (!coupon || !coupon.active || (coupon.expires_at && Date.parse(coupon.expires_at) < Date.now()) || subtotal < coupon.min_subtotal_paise)
      throw new CheckoutError("This discount code is unavailable for your bag.");
    percent = coupon.percent_off;
  }
  const quote: Quote = { lines, settings, mode: paymentMode, ...totals(lines, settings, input.delivery, percent) };
  return { quote, catalogStock };
}
export async function limit(request: Request, group: string, maximum = 30) {
  // Hosting edge supplies this header. Self-hosted deployments share a conservative bucket by default.
  const peer = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "unknown" : "shared";
  const bucket = keyHash(group + ":" + peer);
  const client = adminDb();
  let allowed: boolean;
  if (client) {
    const { data, error } = await client.rpc("commerce_rate_limit", { p_bucket: bucket, p_max: maximum });
    if (error) throw new CheckoutError("Please try again later.", 503);
    allowed = data === true;
  } else { allowed = localLimit(bucket, maximum); }
  if (!allowed) throw new CheckoutError("Too many requests. Please try again in a minute.", 429);
}
export function failure(error: unknown) {
  if (error instanceof z.ZodError) return Response.json({ error: error.issues[0]?.message || "Check the form and try again." }, { status: 422 });
  if (error instanceof CheckoutError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError) return Response.json({ error: "Invalid request." }, { status: 400 });
  console.error("Commerce request failed", error instanceof Error ? error.name : "Unexpected error");
  return Response.json({ error: "The order service is temporarily unavailable. Please try again." }, { status: 503 });
}
export async function jsonBody(request: Request) {
  if (!isSameOrigin(request)) throw new CheckoutError("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new CheckoutError("Use a JSON request.", 415);
  const text = await request.text();
  if (text.length > 32000) throw new CheckoutError("This request is too large.", 413);
  return JSON.parse(text) as unknown;
}
