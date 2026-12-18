import { z } from "zod";

export const field = (limit = 180) => z.string().trim().min(1,"This field is required.").max(limit);
export const email = z.email("Enter a valid email address.").max(254).transform(v=>v.trim().toLowerCase());
export const phone = z.string().trim().regex(/^(?:\+91[ -]?)?[6-9]\d{9}$/,"Enter a valid Indian mobile number.");
export const pin = z.string().regex(/^[1-9]\d{5}$/,"Enter a six-digit Indian PIN code.");
export const newsletter = z.object({email,consent:z.literal(true,"Please agree to receive orchard updates.")});
export const bulk = z.object({name:field(),email,phone,company:field(),location:field(),purpose:z.enum(["Hospitality","Retail or wholesale","Corporate gifting","Events","Other"]),quantity:field(120),message:z.string().trim().max(4000).default("")});
export const seller = z.object({name:field(),email,phone,location:field(),varieties:field(1200),capacity:field(180),season:field(180),about:z.string().trim().max(4000).default("")});
export const contact = z.object({name:field(),email,subject:field(180),message:field(4000)});
export const address = z.object({name:field(),phone,line1:field(240),line2:z.string().trim().max(240).default(""),city:field(),state:field(),pin_code:pin});
export const profile = z.object({name:field(),phone:z.union([phone,z.literal("")])});
export const deliverySchema = z.object({pickupPins:z.array(z.string().regex(/^[1-9][0-9]{5}$/)).max(20).default([]),indiaWideEstimates:z.boolean().default(false),pickupPin:z.union([z.literal(""),z.string().regex(/^[1-9][0-9]{5}$/)]).default(""),standardPaise:z.number().int().nonnegative(),expressPaise:z.number().int().nonnegative(),freeAbovePaise:z.number().int().nonnegative(),codEnabled:z.boolean(),expressEnabled:z.boolean(),pinPrefixes:z.array(z.string().regex(/^[1-9]\d{0,5}$/)).max(500)});
export const listing = z.object({name:field(140),variety_id:z.uuid(),origin:field(),region:field(),flavor:field(500),description:field(3000),sweetness:z.coerce.number().int().min(1).max(5),tanginess:z.coerce.number().int().min(1).max(5),fiber:field(60),texture:field(80),uses:z.array(field(80)).min(1),season_months:z.array(z.number().int().min(1).max(12)).min(1),storage:field(600),ripening:field(600),weight_grams:z.coerce.number().int().min(1).max(100000),price_paise:z.coerce.number().int().min(1).max(100000000),stock:z.coerce.number().int().min(0).max(1000000),image_url:field(1000)});
