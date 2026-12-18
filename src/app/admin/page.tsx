import { gate,DeskHeader } from "@/components/operations/Protected";
import AdminRecords from "@/components/operations/AdminRecords";
import { AdminAnalytics } from "@/components/analytics/AdminAnalytics";
import { sessionClient } from "@/lib/operations/auth";
import { friendly,rupees } from "@/lib/operations/resources";
export const dynamic="force-dynamic";
export const metadata={title:"Store administration",robots:{index:false,follow:false}};
type Performance={product_name:string;units:number;total_paise:number};
export default async function Admin({searchParams}:{searchParams:Promise<{from?:string|string[];to?:string|string[]}>}){
 const {user,page}=await gate("admin");if(page||!user)return page;const db=(await sessionClient())!;
 const {data:m,error}=await db.rpc("operations_overview");if(error)throw new Error("Store metrics could not be loaded.");
 return <main id="main-content" className="ops-page ops-admin"><DeskHeader title="Store administration." {...user}/>
 <div className="ops-metrics">{[["Revenue recorded",rupees(m.revenue)],["Total orders",m.orders],["Customers",m.customers],["Packs at low stock",m.lowStock]].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}</div>
 <div className="ops-dashboard-grid"><section className="ops-section"><h2>Order distribution</h2>{Object.keys(m.distribution).length?Object.entries(m.distribution).map(([s,n])=><p key={s}>{friendly(s)} · {String(n)}</p>):<p>No orders yet.</p>}</section><section className="ops-section"><h2>Product performance</h2>{m.topProducts.length?(m.topProducts as Performance[]).map(p=><p key={p.product_name}>{p.product_name} · {p.units} packs · {rupees(p.total_paise)}</p>):<p>Confirmed orders will appear here.</p>}</section></div><AdminAnalytics params={await searchParams}/><AdminRecords/></main>;
}
