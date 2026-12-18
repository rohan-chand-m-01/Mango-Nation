"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight,Leaf,Mail,MapPin,Package } from "lucide-react";
import "./operations.css";
type Area="account"|"admin"|"seller";
export default function SignIn({area,configured}:{area:Area;configured:boolean}){
 const router=useRouter(),[address,setAddress]=useState(""),[code,setCode]=useState(""),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const title=area==="account"?"Your orchard account.":area==="seller"?"Seller workspace.":"Store administration.";
 return <main id="main-content" className="ops-page signin-page"><div className="signin-intro"><span className="signin-brand"><Leaf size={19} strokeWidth={1.5}/> Mango Nation</span><h1>{title}</h1><p>{area==="account"?"Follow your deliveries, save an address and revisit the mangoes you love.":area==="seller"?"Manage your approved listings, inventory and assigned orders.":"Sign in with an authorised store administrator account."}</p>{area==="account"&&<ul className="signin-benefits"><li><Package size={18}/> Track your orders</li><li><MapPin size={18}/> Save delivery addresses</li></ul>}</div><section className="ops-panel signin-card"><span className="signin-icon"><Mail size={22}/></span><h2>{sent?"Check your inbox.":"Sign in by email."}</h2><p className="signin-help">{sent?"Enter the code from your email to continue.":"Enter your email and we’ll send you a one-time sign-in code."}</p>
 {configured?<form className="ops-stack" onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage("");try{
 const r=await fetch("/api/operations/public/"+(sent?"verify":"login"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:address,code})});
 const d=await r.json();if(!r.ok)throw new Error(d.error);if(sent){router.refresh();}else{setSent(true);setMessage("We sent a sign-in code to "+address+".");}
 }catch(err){setMessage(err instanceof Error?err.message:"Please try again.");}finally{setBusy(false);}}}>
 {sent?<label>Email code<input required inputMode="numeric" pattern="[0-9]{6,10}" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)}/></label>:<label>Email address<input type="email" required autoComplete="email" value={address} onChange={e=>setAddress(e.target.value)}/></label>}
 <button disabled={busy} className="ops-button">{busy?"Please wait…":sent?"Verify & sign in":"Send sign-in code"} <ArrowRight size={16}/></button>{sent&&<button type="button" className="ops-textlink" onClick={()=>{setSent(false);setCode("");setMessage("");}}>Change email or request a new code</button>}<p role="status">{message}</p></form>:<p className="ops-note">This storefront is in preview. Email sign-in opens when the store connects its authentication service.</p>}
 <div className="signin-footer"><Link className="ops-textlink" href={area==="seller"?"/sell":"/shop"}>{area==="seller"?"Apply to sell mangoes":"Explore the mango collection"} ↗</Link></div></section></main>;
}
export function SignOut(){
 const router=useRouter(),[error,setError]=useState("");
 return <><button className="ops-textlink" onClick={async()=>{try{const r=await fetch("/api/operations/public/logout",{method:"POST"});if(!r.ok)throw new Error();router.refresh();}catch{setError("Sign-out failed. Try again.");}}}>Sign out</button>{error&&<span role="alert">{error}</span>}</>
}
