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
 if(!canAccess(area,user.roles))return {page:area==="seller"?<main id="main-content" className="ops-page"><h1>Seller access</h1><p>This workspace opens once your seller application is approved.</p><Link href="/sell" className="ops-textlink">Apply to sell ↗</Link></main>:<main id="main-content" className="ops-page customer-welcome"><span className="ops-eyebrow">Mango Nation</span><h1>Welcome to your account.</h1><p>Add your name and delivery address, or explore the mango collection.</p><div className="welcome-actions"><Link href="/account#profile" className="ops-button">Add your details ↗</Link><Link href="/account#addresses" className="ops-textlink">Save an address ↗</Link><Link href="/shop" className="ops-textlink">Shop mangoes ↗</Link></div></main>};
 if(area==="admin"&&requiresAdminMfa(user.roles,user.aal))return {page:<AdminMfa/>};
 return {user};
}
export function DeskHeader({title,email,roles}:{title:string,email:string,roles:string[]}){
 return <header className="ops-desk-head"><div><span className="ops-eyebrow">Mango Nation</span><h1>{title}</h1><p>{email}</p></div><div className="ops-desk-links">{!isAdminOnly(roles)&&<Link href="/account">Account</Link>}{roles.includes("seller")&&<Link href="/seller">Seller</Link>}{roles.includes("admin")&&<Link href="/admin">Admin</Link>}<SignOut/></div></header>
}
