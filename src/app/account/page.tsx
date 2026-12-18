import Link from "next/link";
import { gate,DeskHeader } from "@/components/operations/Protected";
import { DeskForm,type DeskField } from "@/components/operations/DeskForm";
import Wishlist from "@/components/operations/Wishlist";
import { sessionClient } from "@/lib/operations/auth";
import { friendly,rupees } from "@/lib/operations/resources";
import { ShipmentTimeline } from "@/components/commerce/ShipmentTimeline";
import type { ShipmentEvent } from "@/lib/commerce/types";
export const dynamic="force-dynamic";
export const metadata={title:"Your account",robots:{index:false,follow:false}};
const addressFields:DeskField[]=[{name:"name",label:"Recipient name"},{name:"phone",label:"Mobile number"},{name:"line1",label:"House and street"},{name:"line2",label:"Locality or landmark",optional:true},{name:"city"},{name:"state"},{name:"pin_code",label:"PIN code"}];
type OrderItem={id:string;product_name:string;quantity:number;weight:string;unit_price_paise:number;product_variants:{product_id:string}|null};
type Order={id:string;status:string;total_paise:number;created_at:string;order_items:OrderItem[];shipments:ShipmentEvent[]};
export default async function Account(){
 const {page,user}=await gate("account");if(page||!user)return page;
 const db=(await sessionClient())!;
 const [profile,addresses,orders,support,applications]=await Promise.all([
 db.from("profiles").select("name,phone").eq("id",user.id).single(),
 db.from("addresses").select("*").eq("user_id",user.id).order("created_at",{ascending:false}),
 db.from("orders").select("id,status,total_paise,created_at,order_items(id,product_name,quantity,weight,unit_price_paise,product_variants(product_id)),shipments(id,status,created_at,carrier,tracking_number)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
 db.from("support_requests").select("id,subject,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
 db.from("seller_applications").select("id,name,status").eq("user_id",user.id).order("created_at",{ascending:false})
 ]);
 if([profile,addresses,orders,support,applications].some(r=>r.error))throw new Error("Account data could not be loaded.");
 return <main id="main-content" className="ops-page"><DeskHeader title="Your account." {...user}/>{(!profile.data?.name||!addresses.data?.length)&&<section className="account-start"><span className="ops-eyebrow">Getting started</span><h2>Make yourself at home.</h2><p>Add your name and delivery address for a smoother checkout, or browse the mango collection.</p><div className="welcome-actions"><Link href="#profile" className="ops-button">Your profile</Link><Link href="#addresses" className="ops-textlink">Delivery address ↗</Link><Link href="/shop" className="ops-textlink">Shop mangoes ↗</Link></div></section>}<div className="ops-dashboard-grid">
 <section className="ops-section ops-wide"><h2>Your orders</h2>{orders.data?.length?(orders.data as unknown as Order[]).map(o=><details key={o.id}><summary>Order {o.id.slice(0,8).toUpperCase()} · {rupees(o.total_paise)} · {friendly(o.status)}</summary><p>{new Date(o.created_at).toLocaleDateString("en-IN")} · {o.id}</p>{o.order_items.map(i=><div key={i.id}><p>{i.product_name} · {i.weight} × {i.quantity} · {rupees(i.quantity*i.unit_price_paise)}</p>{o.status==="delivered"&&i.product_variants&&<details><summary>Review this mango</summary><DeskForm area="account" action="review" fields={[{name:"rating",type:"number",label:"Rating from 1 to 5"},{name:"body",type:"textarea",label:"Your review"}]} base={{id:i.product_variants.product_id}} submit="Submit review"/></details>}</div>)}<h3>Tracking</h3><ol className="ops-timeline"><ShipmentTimeline placedAt={o.created_at} events={o.shipments}/></ol>{["confirmed","packed"].includes(o.status)&&<details><summary>Request cancellation</summary><DeskForm area="account" action="cancel" fields={[{name:"message",label:"Reason",type:"textarea"}]} base={{id:o.id}} submit="Send request" confirmMessage="Request cancellation of this order?"/></details>}</details>):<p>Your orders will appear here after checkout. <Link href="/shop" className="ops-textlink">Shop mangoes ↗</Link></p>}</section>
 <section id="profile" className="ops-section"><h2>Profile</h2><DeskForm area="account" action="profile" fields={[{name:"name",label:"Full name"},{name:"phone",label:"Mobile number",optional:true}]} initial={profile.data||{}}/></section>
 <section id="addresses" className="ops-section"><h2>Saved addresses</h2>{addresses.data?.map(a=><details key={a.id}><summary>{a.name} · {a.city}</summary><DeskForm area="account" action="address" fields={addressFields} base={{id:a.id}} initial={a}/><DeskForm area="account" action="remove-address" fields={[]} base={{id:a.id}} submit="Remove address" confirmMessage="Remove this address?"/></details>)}<details open={!addresses.data?.length}><summary>Add a delivery address</summary><DeskForm area="account" action="address" fields={addressFields} submit="Save address"/></details></section>
 <Wishlist/><section className="ops-section"><h2>Support requests</h2>{support.data?.length?support.data.map(s=><p key={s.id}>{s.subject} · {friendly(s.status)}</p>):<p>You have no support requests.</p>}<Link href="/contact" className="ops-textlink">Contact the team ↗</Link></section>
 {!!applications.data?.length&&<section className="ops-section"><h2>Seller applications</h2>{applications.data.map(a=><p key={a.id}>{a.name} · {friendly(a.status)}</p>)}</section>}</div></main>;
}
