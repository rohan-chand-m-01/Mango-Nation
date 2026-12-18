import type { ShipmentEvent } from "@/lib/commerce/types";
import { friendly } from "@/lib/operations/resources";

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export function ShipmentTimeline({ placedAt, events = [] }: { placedAt: string; events?: ShipmentEvent[] }) {
  const sorted = events.toSorted((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <>
      <li>Order placed · {date.format(new Date(placedAt))}</li>
      {sorted.map(event => (
        <li key={event.id}>
          {friendly(event.status)} · {date.format(new Date(event.created_at))}
          {event.carrier && <> · {event.carrier}</>}
          {event.tracking_number && <> · Tracking number {event.tracking_number}</>}
        </li>
      ))}
    </>
  );
}
