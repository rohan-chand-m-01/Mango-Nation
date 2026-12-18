import "server-only";
import { z } from "zod";
import { pinSchema } from "@/lib/commerce/validation";
import { getIdentity,serviceClient,sessionClient } from "./auth";
import { canAccess,requiresAdminMfa } from "./access";
import { ApiError } from "./persistence";
import { resources } from "./resources";
import { address,deliverySchema,field,listing,phone,profile } from "./validation";
import { storefrontSchema } from "./settings";
export async function authorize(area:"account"|"seller"|"admin"){
 const user=await getIdentity(),db=await sessionClient();
 if(!user||!db)throw new ApiError(401,"Sign in to continue.");
 if(area==="admin"&&requiresAdminMfa(user.roles,user.aal))throw new ApiError(403,"Complete administrator two-step verification to continue.");
 if(!canAccess(area,user.roles))throw new ApiError(403,"This workspace requires an authorised account.");
 return {user,db};
}
function checked(result:{error:{code?:string;message:string}|null}){
 if(result.error)throw new ApiError(result.error.code==="23505"?409:400,"The change could not be saved. Check the entries and current status.");
}
const id=z.uuid(),integer=z.number().int();
export async function mutateAccount(action:string,args:Record<string,unknown>){
 const {db,user}=await authorize("account");
 if(action==="profile"){checked(await db.from("profiles").update({...profile.parse(args),updated_at:new Date().toISOString()}).eq("id",user.id));return;}
 if(action==="address"){const value=address.parse(args);checked(args.id?await db.from("addresses").update(value).eq("id",id.parse(args.id)).eq("user_id",user.id):await db.from("addresses").insert({...value,user_id:user.id}));return;}
 if(action==="remove-address"){checked(await db.from("addresses").delete().eq("id",id.parse(args.id)).eq("user_id",user.id));return;}
 if(action==="cancel"){checked(await db.rpc("open_cancellation",{p_order:id.parse(args.id),p_message:field(2000).parse(args.message)}));return;}
 if(action==="review"){checked(await db.rpc("submit_review",{p_product:id.parse(args.id),p_rating:integer.min(1).max(5).parse(args.rating),p_body:field(3000).parse(args.body)}));return;}
 throw new ApiError(404,"Unknown action.");
}
export async function mutateSeller(action:string,args:Record<string,unknown>){
 const {user,db}=await authorize("seller");
 const {data:s}=await db.from("sellers").select("id").eq("user_id",user.id).single();
 if(!s)throw new ApiError(403,"An approved seller account is required.");
 if(action==="profile"){checked(await db.from("sellers").update(z.object({name:field(),location:field(),about:z.string().max(4000)}).parse(args)).eq("id",s.id));return;}
 if(action==="inventory"){checked(await db.rpc("adjust_inventory",{p_variant:id.parse(args.id),p_change:integer.min(-1000000).max(1000000).parse(args.change)}));return;}
 if(action==="listing"){const value=listing.parse(args);validateImage(value.image_url);
 checked(await serviceClient()!.from("seller_listing_submissions").insert({seller_id:s.id,payload:value}));return;}
 throw new ApiError(404,"Unknown action.");
}
function validateImage(url:string) {
 if(/^\/images\/[a-zA-Z0-9_-]+\.(webp|avif|jpe?g|png)$/.test(url))return;
 const prefix=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"")+"/storage/v1/object/public/product-images/";
 if(url.startsWith(prefix)&&!url.includes("..")&&!url.includes("%")&&!url.includes("?"))return;
 throw new ApiError(400,"Use a photograph from the product-images bucket or the local image library.");
}
const validators:Record<string,z.ZodType>={
 pin:pinSchema,delivery:z.enum(["standard","express"]),min_days:integer.min(0).max(365),max_days:integer.min(0).max(365),
 regular_price_paise:integer.positive().nullable(),
 name:field(120),slug:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(180),variety_id:id,category_id:id.nullable(),origin:field(),region:field(),flavor:field(500),description:field(5000),sweetness:integer.min(1).max(5),tanginess:integer.min(1).max(5),fiber:z.enum(["Smooth","Light fibre","Fibrous"]),texture:z.enum(["Creamy","Firm","Juicy"]),uses:z.array(z.enum(["Eating fresh","Shakes","Desserts","Pickles","Gifting"])),season_months:z.array(integer.min(1).max(12)),featured:z.boolean(),storage:field(1000),ripening:field(1000),label:field(80),product_id:id,weight_grams:integer.positive(),price_paise:integer.positive(),url:field(1000),alt:field(),sort_order:integer.nonnegative(),code:z.string().regex(/^[A-Z0-9_-]{1,32}$/),percent_off:integer.min(1).max(99),min_subtotal_paise:integer.nonnegative(),active:z.boolean(),expires_at:z.iso.datetime().nullable(),approved:z.boolean(),phone:z.union([phone,z.literal("")]),location:field(),about:z.string().max(4000)
};
export async function mutateAdmin(resource:string,action:string,args:Record<string,unknown>){
 const {db}=await authorize("admin");
 const def=Object.hasOwn(resources,resource)?resources[resource]:null;if(!def)throw new ApiError(404,"Unknown section.");
 const primary=def.primary||"id",key=resource==="site_settings"?z.enum(["storefront","delivery"]).parse(args.id):action==="create"?undefined:id.parse(args.id);
 if(action==="document"&&resource==="seller_applications"){const {data}=await db.from(resource).select("document_path").eq("id",key!).single();
 if(!data?.document_path)throw new ApiError(404,"Document unavailable.");
 const doc=await serviceClient()!.storage.from("seller-documents").createSignedUrl(data.document_path,60,{download:"supporting-document.pdf"});checked(doc);
 return {url:doc.data?.signedUrl};}
 if(action==="application"&&resource==="seller_applications"){checked(await db.rpc("review_seller_application",{p_id:key,p_status:z.enum(["under_review","approved","rejected"]).parse(args.status)}));return;}
 if(action==="moderate"&&resource==="seller_listing_submissions"){checked(await db.rpc("review_listing",{p_id:key,p_approve:z.boolean().parse(args.approve)}));return;}
 if(action==="fulfil"&&resource==="orders"){
 const status=z.enum(["packed","shipped","delivered"]).parse(args.status);
 const carrier=z.string().trim().max(100).parse(args.carrier??"");
 const tracking=z.string().trim().max(160).parse(args.tracking??"");
 if(status==="shipped"&&(!carrier||!tracking))throw new ApiError(400,"Enter the carrier and tracking number before marking the order shipped.");
 checked(await db.rpc("update_fulfilment",{p_order:key,p_status:status,p_carrier:carrier,p_tracking:tracking}));return;}
 if(action==="inventory"&&resource==="inventory"){checked(await db.rpc("adjust_inventory",{p_variant:key,p_change:integer.min(-1000000).max(1000000).parse(args.change)}));return;}
 if(action==="delete"&&def.remove){checked(await db.from(resource).delete().eq(primary,key!));return;}
 if((action==="create"&&def.create)||(action==="edit"&&def.edit)){
 const values=z.record(z.string(),z.unknown()).parse(args.values),payload:Record<string,unknown>={};
 for(const prop of def.edit??[]) {
   if(!Object.hasOwn(values,prop)){if(action==="create"&&!["expires_at","category_id","regular_price_paise"].includes(prop))throw new ApiError(400,"Missing "+prop.replaceAll("_"," "));continue;}
   const shape=prop==="status"?z.enum(def.statuses!):prop==="value"?(key==="storefront"?storefrontSchema:deliverySchema):validators[prop];
   if(!shape)throw new ApiError(400,"Unknown field.");payload[prop]=shape.parse(values[prop]);
   if(prop==="url")validateImage(String(payload.url));
 }
 if(!Object.keys(payload).length)throw new ApiError(400,"No changes were supplied.");
 if(action==="create" && resource==="product_variants"){
   const result=await db.rpc("create_variant_with_stock",{p_product:payload.product_id,p_label:payload.label,p_grams:payload.weight_grams,p_price:payload.price_paise,p_regular_price:payload.regular_price_paise??null});
   if(result.error?.message.includes("product_variants_regular_price_above_sale"))throw new ApiError(400,"Regular price must be higher than the selling price.");
   checked(result);return;
 }
 const result=action==="create"?await db.from(resource).insert(payload):await db.from(resource).update(payload).eq(primary,key!);
 if(resource==="product_variants"&&result.error?.message.includes("product_variants_regular_price_above_sale"))throw new ApiError(400,"Regular price must be higher than the selling price.");
 if(resource==="delivery_coverage"&&result.error?.message.includes("delivery_coverage_window"))throw new ApiError(400,"Maximum delivery days must be at least the minimum.");
 if(resource==="delivery_coverage"&&result.error?.code==="23505")throw new ApiError(409,"This PIN code already has a window for that delivery method.");
 checked(result);return;
 }
 throw new ApiError(400,"This action is unavailable.");
}
