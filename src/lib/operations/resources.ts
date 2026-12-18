export type Resource = {
 label:string; columns:string[]; search?:string; filter?:string; statuses?:string[]; primary?:string;
 edit?:string[]; create?:boolean; remove?:boolean;
};
const productFields=["name","slug","variety_id","category_id","origin","region","flavor","description","sweetness","tanginess","fiber","texture","uses","season_months","featured","storage","ripening","status"];
export const resources:Record<string,Resource>={
 orders:{label:"Orders",columns:["id","email","status","total_paise","payment_method","shipping_address","created_at"],search:"email",filter:"status",statuses:["awaiting_payment","confirmed","packed","shipped","delivered","cancelled","expired","payment_review"]},
 delivery_coverage:{label:"Delivery PIN codes",columns:["id","pin","delivery","min_days","max_days"],search:"pin",filter:"delivery",statuses:["standard","express"],edit:["pin","delivery","min_days","max_days"],create:true,remove:true},
 refunds:{label:"Refunds",columns:["provider_refund_id","order_id","amount_paise","status","created_at"],primary:"provider_refund_id",search:"provider_refund_id",filter:"status",statuses:["pending","processed","failed"]},
 profiles:{label:"Customers",columns:["id","name","email","phone","created_at"],search:"email",edit:["name","phone"]},
 products:{label:"Products",columns:["id",...productFields],search:"name",filter:"status",statuses:["draft","pending","published","rejected"],edit:productFields,create:true,remove:true},
 product_variants:{label:"Pack sizes",columns:["id","label","product_id","weight_grams","price_paise","regular_price_paise"],search:"label",edit:["label","product_id","weight_grams","price_paise","regular_price_paise"],create:true,remove:true},
 product_images:{label:"Product photographs",columns:["id","alt","product_id","url","sort_order"],search:"alt",edit:["product_id","url","alt","sort_order"],create:true,remove:true},
 inventory:{label:"Inventory",columns:["variant_id","stock"],primary:"variant_id"},
 mango_varieties:{label:"Mango varieties",columns:["id","name"],search:"name",edit:["name"],create:true,remove:true},
 product_categories:{label:"Categories",columns:["id","name"],search:"name",edit:["name"],create:true,remove:true},
 seller_applications:{label:"Seller applications",columns:["id","name","email","phone","location","status","varieties","capacity","season","about","document_path","created_at"],search:"name",filter:"status",statuses:["submitted","under_review","approved","rejected"]},
 seller_listing_submissions:{label:"Listing approvals",columns:["id","seller_id","status","payload","created_at"],filter:"status",statuses:["pending","approved","rejected"]},
 sellers:{label:"Seller profiles",columns:["id","name","location","about"],search:"name",edit:["name","location","about"]},
 bulk_enquiries:{label:"Bulk enquiries",columns:["id","company","name","email","phone","status","location","quantity","purpose","message","created_at"],search:"company",filter:"status",statuses:["new","in_progress","closed"],edit:["status"]},
 coupons:{label:"Coupons",columns:["id","code","percent_off","min_subtotal_paise","active","expires_at"],search:"code",edit:["code","percent_off","min_subtotal_paise","active","expires_at"],create:true,remove:true},
 reviews:{label:"Reviews",columns:["id","body","rating","approved","product_id","created_at"],search:"body",edit:["approved"],remove:true},
 newsletter_subscriptions:{label:"Subscribers",columns:["id","email","consent","created_at"],search:"email",remove:true},
 support_requests:{label:"Support & cancellations",columns:["id","subject","email","status","message","kind","order_id","created_at"],search:"email",filter:"status",statuses:["open","in_progress","closed"],edit:["status"]},
 site_settings:{label:"Store settings",columns:["key","value"],primary:"key",edit:["value"]},
};
export const friendly=(s:string)=>s.replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
export const rupees=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n/100);
