import type { CartItem, Delivery, DeliverySettings } from "./types";

export const defaultDelivery: DeliverySettings = {
  indiaWideEstimates: false, pickupPin: "", pickupPins: [],
  standardPaise: 8000, expressPaise: 15000, freeAbovePaise: 150000,
  codEnabled: false, expressEnabled: false, pinPrefixes: [],
};
export class CheckoutError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export const MAX_ORDER_WEIGHT_GRAMS = 2_000_000;
export function checkOrderWeight(weightGrams: number) {
  if (weightGrams > MAX_ORDER_WEIGHT_GRAMS)
    throw new CheckoutError("Orders over 2,000 kg need a bulk enquiry.");
}
export function canDeliver(pin: string, settings: DeliverySettings) {
  return /^[1-9]\d{5}$/.test(pin) && (!settings.pinPrefixes.length || settings.pinPrefixes.some(prefix => pin.startsWith(prefix)));
}
export function totals(lines: CartItem[], settings: DeliverySettings, delivery: Delivery, percent: number) {
  if (delivery === "express" && !settings.expressEnabled) throw new CheckoutError("Express delivery is unavailable.");
  let subtotalPaise = 0;
  for (const line of lines) {
    if (line.quantity > line.available) throw new CheckoutError(`Please update the quantity of ${line.name} (${line.weight}).`, 409);
    subtotalPaise += Math.round(line.price * 100) * line.quantity;
  }
  const discountPaise = Math.floor(subtotalPaise * percent / 100);
  const shippingPaise = delivery === "express" ? settings.expressPaise
    : subtotalPaise - discountPaise >= settings.freeAbovePaise ? 0 : settings.standardPaise;
  return { subtotalPaise, discountPaise, shippingPaise, totalPaise: subtotalPaise - discountPaise + shippingPaise };
}
