import { z } from "zod";
import { CheckoutError } from "@/lib/commerce/pricing";
import { failure, jsonBody, limit, requireDb } from "@/lib/commerce/server";
import { analyticsKinds } from "@/lib/analytics/types";

const eventSchema = z.strictObject({
  id: z.uuid(),
  visitId: z.uuid(),
  kind: z.enum(analyticsKinds),
});

export async function POST(request: Request) {
  try {
    if (!request.headers.has("origin")) throw new CheckoutError("Invalid request origin.", 403);
    const event = eventSchema.parse(await jsonBody(request));
    await limit(request, "analytics", 600);
    const { error } = await requireDb().rpc("record_website_event", {
      p_id: event.id, p_visit: event.visitId, p_kind: event.kind,
    });
    if (error) throw new CheckoutError("Analytics is temporarily unavailable.", 503);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
