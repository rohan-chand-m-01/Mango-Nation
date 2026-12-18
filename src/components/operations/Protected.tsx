import Link from "next/link";
import { redirect } from "next/navigation";
import { connection,getIdentity } from "@/lib/operations/auth";
import { canAccess,isAdminOnly,requiresAdminMfa } from "@/lib/operations/access";
import SignIn,{SignOut} from "./SignIn";
import Wishlist from "./Wishlist";
import AdminMfa from "./AdminMfa";
export async function gate(area:"account"|"admin"|"seller"){
 const user=await getIdentity();
 if(!user)return {page:<><SignIn area={area} configured={Boolean(connection())}/>{area==="account"&&<div className="ops-page ops-saved-area"><Wishlist/></div>}</>};
 if(area!=="admin"&&isAdminOnly(user.roles))redirect("/admin");
 if(!canAccess(area,user.roles))return {page:<main id="main-content" className="ops-page"><h1>{area==="seller"?"Seller access":"Restricted workspace"}</h1><p>{area==="seller"?"This workspace opens once your seller application is approved.":"Your account does not have administrator access."}</p><Link href={area==="seller"?"/sell":"/account"} className="ops-textlink">{area==="seller"?"Apply to sell":"Open your account"} ↗</Link></main>};
 if(area==="admin"&&requiresAdminMfa(user.roles,user.aal))return {page:<AdminMfa/>};
 return {user};
}
export function DeskHeader({title,email,roles}:{title:string,email:string,roles:string[]}){
 return <header className="ops-desk-head"><div><span className="ops-eyebrow">Mango Nation</span><h1>{title}</h1><p>{email}</p></div><div className="ops-desk-links">{!isAdminOnly(roles)&&<Link href="/account">Account</Link>}{roles.includes("seller")&&<Link href="/seller">Seller</Link>}{roles.includes("admin")&&<Link href="/admin">Admin</Link>}<SignOut/></div></header>
}
