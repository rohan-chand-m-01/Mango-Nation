import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { connection } from "./auth";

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
export const getSiteSettings = cache(async ():Promise<SiteSettings> => {
  const config = connection();
  if (!config) return schema.parse({});
  const db = createClient(config.url, config.key, { auth: { persistSession:false, autoRefreshToken:false } });
  const {data,error}=await db.from("site_settings").select("value").eq("key","storefront").maybeSingle();
  if (error) throw new Error("Storefront settings could not be loaded.");
  return schema.parse(data?.value ?? {});
});
export const getApprovedReviews = cache(async ():Promise<{id:string;body:string;rating:number;created_at:string}[]> => {
  const config=connection();
  if(!config)return [];
  const db=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await db.from("reviews").select("id,body,rating,created_at").eq("approved",true).order("created_at",{ascending:false}).limit(3);
  if(error)throw new Error("Customer reviews could not be loaded.");
  return data??[];
});
