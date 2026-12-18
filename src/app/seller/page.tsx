import { gate,DeskHeader } from "@/components/operations/Protected";
import { DeskForm,type DeskField } from "@/components/operations/DeskForm";
import PhotoUpload from "@/components/operations/PhotoUpload";
import { friendly,rupees } from "@/lib/operations/resources";
import { sessionClient } from "@/lib/operations/auth";
export const dynamic="force-dynamic";
export const metadata={title:"Seller workspace",robots:{index:false,follow:false}};
type Stock={id:string;name:string;label:string;stock:number};
type OrderItem={order_id:string;product_name:string;weight:string;quantity:number;status:string};
export default async function Seller(){
 const {user,page}=await gate("seller");if(page||!user)return page;const db=(await sessionClient())!;
 const [s,metrics,varieties]=await Promise.all([db.from("sellers").select("id,name,location,about").eq("user_id",user.id).single(),db.rpc("seller_overview"),db.from("mango_varieties").select("id,name").order("name")]);
 if(s.error||metrics.error||varieties.error)throw new Error("Seller records could not be loaded.");
 const {data:sub,error}=await db.from("seller_listing_submissions").select("id,payload,status").eq("seller_id",s.data!.id).order("created_at",{ascending:false});
 if(error)throw new Error("Listing submissions could not be loaded.");
 const keyFields:DeskField[]=[{name:"name",label:"Listing name"},{name:"variety_id",label:"Variety ID",type:"select",options:varieties.data?.map(v=>v.id)},{name:"origin",label:"Orchard or district"},{name:"region",label:"State"},{name:"flavor",label:"Flavour profile"},{name:"description",type:"textarea"},{name:"sweetness",label:"Sweetness · 1–5",type:"number"},{name:"tanginess",label:"Tanginess · 1–5",type:"number"},{name:"fiber",label:"Fibre",type:"select",options:["Smooth","Light fibre","Fibrous"]},{name:"texture",type:"select",options:["Creamy","Firm","Juicy"]},{name:"uses",label:"Uses · comma-separated from Eating fresh, Shakes, Desserts, Pickles, Gifting",type:"multi"},{name:"season_months",label:"Harvest months · comma-separated numbers 1–12",type:"months"},{name:"storage",label:"Storage instructions"},{name:"ripening",label:"Ripening instructions"},{name:"weight_grams",type:"number",label:"Pack weight (grams)"},{name:"price_paise",type:"number",label:"Pack price (paise)"},{name:"stock",type:"number",label:"Available packs"},{name:"image_url",label:"Product photograph URL"}];
 return <main id="main-content" className="ops-page"><DeskHeader title="Seller workspace." {...user}/><div className="ops-metrics"><div><small>Confirmed item sales</small><strong>{rupees(metrics.data.sales)}</strong></div><div><small>Packs sold</small><strong>{metrics.data.units}</strong></div></div>
 <div className="ops-dashboard-grid"><section className="ops-section"><h2>Inventory</h2>{(metrics.data.inventory as Stock[]).length?(metrics.data.inventory as Stock[]).map(i=><details key={i.id}><summary>{i.name} · {i.label} · {i.stock} available</summary><DeskForm area="seller" action="inventory" fields={[{name:"change",type:"number",label:"Packs to add or subtract"}]} base={{id:i.id}} submit="Update inventory"/></details>):<p>Your approved products will appear here.</p>}</section>
 <section className="ops-section"><h2>Assigned orders</h2>{(metrics.data.items as OrderItem[]).length?(metrics.data.items as OrderItem[]).map((i,index)=><p key={i.order_id+index}>#{i.order_id.slice(0,8)} · {i.product_name} {i.weight} × {i.quantity} · {friendly(i.status)}</p>):<p>No orders have been assigned yet.</p>}</section>
 <section className="ops-section ops-wide"><h2>Product listings</h2>{sub?.map(i=><p key={i.id}>{i.payload.name} · {friendly(i.status)}</p>)}<details><summary>Submit a listing for approval</summary><p>Choose a variety from the registry.</p><ul>{varieties.data?.map(v=><li key={v.id}>{v.name} · {v.id}</li>)}</ul><PhotoUpload/><DeskForm area="seller" action="listing" fields={keyFields} submit="Submit for review"/></details></section>
 <section className="ops-section"><h2>Seller profile</h2><DeskForm area="seller" action="profile" initial={s.data??{}} fields={[{name:"name",label:"Business name"},{name:"location"},{name:"about",type:"textarea",optional:true}]}/></section></div></main>;
}
