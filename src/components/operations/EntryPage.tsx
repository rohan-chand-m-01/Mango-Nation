import Link from "next/link";
import { Sprout, PackageOpen, Mail } from "lucide-react";
import { getSiteSettings } from "@/lib/operations/settings";
import PublicForm from "./PublicForm";
const copy={
 sell:{title:"Great Mangoes Deserve a Great Market.",category:"Sell with us",intro:"Tell us what grows in your orchard and when it’s ready. Our team reviews every application before a listing reaches the shop.",form:"Your farm details",icon:Sprout},
 bulk:{title:"Big on Mangoes? So Are We.",category:"Bulk orders",intro:"From a summer menu to a season of gifts, tell us the varieties, quantities and timing you have in mind.",form:"Your bulk enquiry",icon:PackageOpen},
 contact:{title:"A line to the orchard.",category:"Contact",intro:"Have a question about a variety, a delivery or your order? Send the team a note. Include your order reference if you have one.",form:"Write to us",icon:Mail}
};
export default async function EntryPage({kind}:{kind:keyof typeof copy}){
 const details=kind==="contact"?await getSiteSettings():null;
 const c=copy[kind],Icon=c.icon;
 return <main id="main-content" className="ops-page ops-entry"><div className="ops-intro"><Link href="/" className="ops-breadcrumb">Mango Nation</Link><span aria-hidden> / </span>{c.category}<div className="ops-intro-inner"><Icon size={34} strokeWidth={1.3}/><h1>{c.title}</h1><p>{c.intro}</p>{details&&<address className="garden-contact"><strong>Garden address</strong><span>{details.address}</span><strong>Phone</strong><a href={"tel:"+details.phone.replace(/[^+0-9]/g,"")}>{details.phone}</a></address>}{kind==="sell"&&<Link href="/seller" className="ops-textlink">Already a partner? Open your dashboard ↗</Link>}</div></div><section className="ops-panel"><h2>{c.form}</h2><PublicForm kind={kind}/></section></main>
}
