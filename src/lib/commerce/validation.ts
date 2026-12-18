import { z } from "zod";

export const states = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
  "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
  "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;
export const pinSchema = z.string().regex(/^[1-9]\d{5}$/, "Enter a six-digit Indian PIN code.");
export const addressSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(100),
  email: z.email("Enter a valid email address.").max(254),
  phone: z.string().trim().regex(/^(?:\+91[ -]?)?[6-9]\d{9}$/, "Enter a valid Indian mobile number."),
  address: z.string().trim().min(5, "Enter your building and street.").max(240),
  locality: z.string().trim().max(100),
  city: z.string().trim().min(2, "Enter your city.").max(80),
  state: z.enum(states, { error: "Select your state or union territory." }),
  pin: pinSchema,
});
export const linesSchema = z.array(z.object({
  variantId: z.uuid(), quantity: z.number().int().min(1).max(99),
})).min(1, "Your bag is empty.").max(50).refine(
  lines => new Set(lines.map(line => line.variantId)).size === lines.length, "Duplicate bag items.",
);
export const quoteSchema = z.object({
  lines: linesSchema,
  coupon: z.string().trim().max(32).regex(/^[A-Za-z0-9_-]*$/).transform(value => value.toUpperCase()).default(""),
  delivery: z.enum(["standard", "express"]).default("standard"),
});
export const orderSchema = quoteSchema.extend({
  address: addressSchema,
  method: z.enum(["sandbox", "razorpay", "cod"]),
  requestId: z.uuid(),
  accessKey: z.uuid(),
  expectedTotal: z.number().int().positive(),
  simulateDecline: z.boolean().optional(),
  analyticsVisit: z.uuid().optional(),
});
export type OrderRequest = z.infer<typeof orderSchema>;
