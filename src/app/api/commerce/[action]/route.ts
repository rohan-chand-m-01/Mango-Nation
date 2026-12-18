import { z } from "zod";
import { getProducts } from "@/lib/catalog/data";
import { isAdminOnly } from "@/lib/operations/access";
import { getIdentity } from "@/lib/operations/auth";
import { canDeliver, CheckoutError } from "@/lib/commerce/pricing";
import { receiveWebhook, startOrder, verifyCallback, verifySchema } from "@/lib/commerce/payment";
import { deliverySettings, failure, jsonBody, limit, quoteCart, requireDb } from "@/lib/commerce/server";
import { orderSchema, pinSchema, quoteSchema } from "@/lib/commerce/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ action: string }> };
const response = (data: unknown) => Response.json(data, { headers: { "Cache-Control": "private, no-store" } });

async function getBag() {
  const user = await getIdentity();
  if (!user || isAdminOnly(user.roles)) return { user: null };
  const db = requireDb();
  const [cart, wishes, products] = await Promise.all([
    db.from("carts").select("revision,cart_items(variant_id,quantity)").eq("user_id", user.id).maybeSingle(),
    db.from("wishlists").select("product_id").eq("user_id", user.id),
    getProducts(),
  ]);
  if (cart.error || wishes.error) throw new CheckoutError("Your saved bag is unavailable.", 503);
  const wishedIds = new Set(wishes.data?.map(w => w.product_id));
  const items = products.flatMap(p => p.variants.flatMap(v => {
    const line = cart.data?.cart_items.find(l => l.variant_id === v.id);
    return line ? [{ variantId: v.id, productSlug: p.slug, name: p.name, weight: v.label, price: v.pricePaise / 100, image: p.image, available: v.stock, quantity: line.quantity }] : [];
  }));
  return { user: user.id, revision: cart.data?.revision ?? 0, items, wishlist: products.filter(p => wishedIds.has(p.id)).map(p => p.slug) };
}
const saveSchema = z.object({
  revision: z.number().int().nonnegative(), lines: z.array(z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(99) })).max(50),
  wishlist: z.array(z.string().max(160)).max(500),
});
async function saveBag(body: unknown) {
  const user = await getIdentity();
  if (!user) throw new CheckoutError("Sign in to save your bag.", 401);
  if (isAdminOnly(user.roles)) throw new CheckoutError("Saved bags are unavailable for administrator accounts.", 403);
  const parsed = saveSchema.parse(body);
  const { data, error } = await requireDb().rpc("save_commerce_bag", { p_user: user.id, p_revision: parsed.revision, p_lines: parsed.lines, p_slugs: parsed.wishlist });
  if (error) throw new CheckoutError(error.message === "bag_changed" ? "Your bag changed on another device." : "Your bag could not be synchronized.", error.message === "bag_changed" ? 409 : 503);
  return { revision: data };
}
export async function GET(request: Request, context: Context) {
  try {
    const { action } = await context.params;
    if (action === "bag") return response(await getBag());
    if (action !== "delivery") throw new CheckoutError("Unknown request.", 404);
    const pin = pinSchema.parse(new URL(request.url).searchParams.get("pin"));
    const available = canDeliver(pin, await deliverySettings());
    return response({ available, message: available ? "Delivery is available for this PIN code." : "Delivery is unavailable for this PIN code." });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request, context: Context) {
  try {
    const { action } = await context.params;
    if (action === "webhook") return response(await receiveWebhook(request));
    if (!["quote", "order", "verify", "bag"].includes(action)) throw new CheckoutError("Unknown request.", 404);
    await limit(request, action, action === "order" ? 12 : 120);
    const body = await jsonBody(request);
    if (action === "order") return response(await startOrder(orderSchema.parse(body)));
    if (action === "verify") return response(await verifyCallback(verifySchema.parse(body)));
    if (action === "bag") return response(await saveBag(body));
    return response((await quoteCart(quoteSchema.parse(body))).quote);
  } catch (error) { return failure(error); }
}
