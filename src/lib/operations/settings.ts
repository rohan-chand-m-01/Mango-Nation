import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { connection } from "./auth";
import type { ProductReview } from "@/lib/catalog/types";

const schema = z.object({
  announcement: z.string().max(220).default("India’s favourite season, delivered fresh."),
  contactEmail: z.union([z.email(), z.literal("")]).default(""),
  phone: z.string().max(32).default("+91 98849 62874"),
  address: z.string().max(500).default("RR Garden, Kondamanallur, Arambakkam"),
  socialLinks: z.array(z.object({label:z.string().max(80),url:z.url({ protocol: /^https$/ })})).default([]),
  valueStrip: z.array(z.string().min(1).max(100)).length(4).default(["Farm-to-Doorstep", "Carefully Selected", "Premium Varieties", "Thoughtful Packaging"]),
  journey: z.array(z.string().min(1).max(300)).length(5).default(["Grown with care.", "Harvested at the right time.", "Carefully sorted.", "Packed with attention.", "Delivered to your doorstep."]),
  policies: z.record(z.string(),z.string().max(20000)).default({}),
});
export type SiteSettings = z.infer<typeof schema>;
export { schema as storefrontSchema };
const readStorefrontSettings = unstable_cache(async (url:string,key:string) => {
  const db = createClient(url, key, { auth: { persistSession:false, autoRefreshToken:false } });
  const {data,error}=await db.from("site_settings").select("value").eq("key","storefront").maybeSingle();
  if (error) throw new Error("Storefront settings could not be loaded.");
  return schema.parse(data?.value ?? {});
}, ["storefront-settings-v1"], { revalidate:30, tags:["storefront"] });
export const getSiteSettings = cache(async ():Promise<SiteSettings> => {
  const config=connection();
  if(!config)return schema.parse({});
  return readStorefrontSettings(config.url,config.key);
});
const readApprovedReviews = unstable_cache(async (url:string,key:string) => {
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.from("reviews").select("id,body,rating,created_at").eq("approved",true).order("created_at",{ascending:false}).limit(3);
  if(error)throw new Error("Customer reviews could not be loaded.");
  return data??[];
}, ["approved-storefront-reviews-v1"], { revalidate:30, tags:["storefront"] });
export const getApprovedReviews = cache(async ():Promise<{id:string;body:string;rating:number;created_at:string}[]> => {
  const config=connection();
  if(!config)return [];
  return readApprovedReviews(config.url,config.key);
});
const readProductReviews = unstable_cache(async (url:string,key:string,productId:string):Promise<ProductReview[]> => {
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.from("reviews").select("id,rating,body,created_at")
    .eq("product_id",productId).eq("approved",true).order("created_at",{ascending:false}).limit(12);
  if(error)throw new Error("The product reviews could not be loaded.");
  return data??[];
}, ["product-reviews-v1"], { revalidate:30, tags:["storefront"] });
export const getProductReviews = cache(async (productId:string):Promise<ProductReview[]> => {
  const config=connection();
  if(!config)return [];
  return readProductReviews(config.url,config.key,productId);
});
