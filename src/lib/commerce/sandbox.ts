import { createHash, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CheckoutError } from "./pricing";
import type { Quote, Receipt } from "./types";
import type { OrderRequest } from "./validation";

export const keyHash = (key: string) => createHash("sha256").update(key).digest("hex");
let connection: DatabaseSync | undefined;
function db() {
  if (!connection) {
    const folder = process.env.SANDBOX_DATA_DIR || path.join(process.env.VERCEL ? tmpdir() : process.cwd(), ".data");
    mkdirSync(folder, { recursive: true });
    connection = new DatabaseSync(path.join(folder, "commerce.sqlite"));
    connection.exec(`
      PRAGMA busy_timeout=5000;
      PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS demo_orders (
        id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, access_hash TEXT NOT NULL,
        fingerprint TEXT NOT NULL, user_id TEXT, receipt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS demo_sold (variant_id TEXT PRIMARY KEY, quantity INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS requests (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    `);
  }
  return connection;
}
export function localLimit(bucket: string, maximum: number) {
  const now = Date.now();
  db().prepare("DELETE FROM requests WHERE expires <= ?").run(now);
  const result = db().prepare(`INSERT INTO requests VALUES (?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`).get(bucket, now + 60000);
  return Number(result?.count) <= maximum;
}
export function sandboxSold(variantId: string) {
  return Number(db().prepare("SELECT quantity FROM demo_sold WHERE variant_id=?").get(variantId)?.quantity ?? 0);
}
export function getSandboxSold(): Record<string, number> {
  return Object.fromEntries(db().prepare("SELECT variant_id,quantity FROM demo_sold").all().map(row => [String(row.variant_id), Number(row.quantity)]));
}
export function fingerprint(input: OrderRequest) {
  return keyHash(JSON.stringify([input.lines, input.coupon, input.delivery, input.address, input.method, input.expectedTotal]));
}
export function existingDemo(input: OrderRequest, userId: string | null) {
  const row = db().prepare("SELECT * FROM demo_orders WHERE request_id=?").get(input.requestId);
  if (!row) return null;
  if (row.access_hash !== keyHash(input.accessKey) || row.fingerprint !== fingerprint(input) || row.user_id !== userId)
    throw new CheckoutError("This checkout has changed. Start a new checkout.", 409);
  return JSON.parse(String(row.receipt)) as Receipt;
}
export function createDemo(input: OrderRequest, userId: string | null, quote: Quote, catalogStock: Map<string, number>) {
  const database = db();
  database.exec("BEGIN IMMEDIATE");
  try {
    const existing = existingDemo(input, userId);
    if (existing) { database.exec("COMMIT"); return existing; }
    if (input.simulateDecline) throw new CheckoutError("The sandbox payment was declined. Choose a successful test payment to try again.", 402);
    for (const line of quote.lines) {
      if (line.quantity + sandboxSold(line.variantId) > (catalogStock.get(line.variantId) ?? 0))
        throw new CheckoutError(`${line.name} is no longer available in that quantity.`, 409);
      database.prepare(`INSERT INTO demo_sold VALUES (?,?) ON CONFLICT(variant_id)
        DO UPDATE SET quantity=quantity+excluded.quantity`).run(line.variantId, line.quantity);
    }
    const receipt: Receipt = {
      id: randomUUID(), created_at: new Date().toISOString(), payment_method: "sandbox", status: "confirmed",
      total_paise: quote.totalPaise, shipping_paise: quote.shippingPaise, discount_paise: quote.discountPaise,
      order_items: quote.lines.map(line => ({
        product_name: line.name, weight: line.weight, quantity: line.quantity, unit_price_paise: Math.round(line.price * 100),
      })),
    };
    database.prepare("INSERT INTO demo_orders VALUES (?,?,?,?,?,?)").run(receipt.id, input.requestId, keyHash(input.accessKey), fingerprint(input), userId, JSON.stringify(receipt));
    database.exec("COMMIT");
    return receipt;
  } catch (error) { database.exec("ROLLBACK"); throw error; }
}
export function demoReceipt(id: string, key: string, userId: string | null) {
  const row = db().prepare("SELECT receipt FROM demo_orders WHERE id=? AND (access_hash=? OR user_id=?)").get(id, keyHash(key), userId);
  return row ? JSON.parse(String(row.receipt)) as Receipt : null;
}
export function listSandboxOrders(userId: string): Receipt[] {
  return db().prepare("SELECT receipt FROM demo_orders WHERE user_id=? ORDER BY rowid DESC LIMIT 100").all(userId).map(row => JSON.parse(String(row.receipt)) as Receipt);
}
