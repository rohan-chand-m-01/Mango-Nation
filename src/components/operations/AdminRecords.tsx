"use client";
import { useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft,ArrowRight,Search } from "lucide-react";
import { resources,friendly } from "@/lib/operations/resources";
import { DeskForm,perform,type DeskField,type Item } from "./DeskForm";
import PhotoUpload from "./PhotoUpload";

const numeric=["weight_grams","sort_order","sweetness","tanginess","percent_off","min_subtotal_paise","max_days","min_days"];
const choices:Record<string,string[]>={fiber:["Smooth","Light fibre","Fibrous"],texture:["Creamy","Firm","Juicy"]};
function editFields(table:string):DeskField[] {
 const def=resources[table];
 return (def.edit||[]).map(name=>{
  if(name==="value")return {name,type:"json",label:"Configuration values (JSON)"};
  if(name==="status"||choices[name])return {name,type:"select",options:choices[name]||def.statuses};
  if(name==="delivery")return {name,type:"select",label:"Delivery method",options:def.statuses};
  if(name==="pin")return {name,label:"PIN code"};
  if(name==="min_days"||name==="max_days")return {name,type:"number",label:name==="min_days"?"Minimum delivery days":"Maximum delivery days"};
  if(["featured","active","approved"].includes(name))return {name,type:"check"};
  if(name==="price_paise")return {name,type:"number",label:"Selling price (paise)"};
  if(name==="regular_price_paise")return {name,type:"number",label:"Regular price before discount (paise)",optional:true};
  if(numeric.includes(name))return {name,type:"number"};
  if(name==="season_months")return {name,type:"months",label:"Harvest months (comma-separated numbers)"};
  if(name==="uses")return {name,type:"multi",label:"Uses · Eating fresh, Shakes, Desserts, Pickles, Gifting (comma-separated)"};
  if(["description","flavor","ripening","storage","about"].includes(name))return {name,type:"textarea"};
  if(name==="expires_at")return {name,optional:true,label:"Expiry date and time (ISO 8601 UTC)"};
  return {name,optional:["category_id","phone"].includes(name)};
 });
}
const stringify=(v:unknown)=>v===null||v===undefined?"—":typeof v==="object"?JSON.stringify(v,null,2):String(v);
function RecordDetail({table,row,reload}:{table:string,row:Item,reload:()=>void}){
 const def=resources[table],id=row[def.primary||"id"],[note,setNote]=useState(""),[busy,setBusy]=useState(false),router=useRouter();
 const go=async(action:string,args:Item={},confirmation?:string)=>{
  if(confirmation&&!window.confirm(confirmation))return;setBusy(true);setNote("");
  try{const r=await perform("admin",action,{id,...args},table);if(r.url){const a=document.createElement("a");a.href=r.url;a.rel="noopener noreferrer";a.click();}else{setNote("Saved.");reload();router.refresh();}}
  catch(e){setNote(e instanceof Error?e.message:"The change could not be saved.");}finally{setBusy(false);}
 };
 const next:Record<string,string>={confirmed:"packed",packed:"shipped",shipped:"delivered"};
 return <div className="ops-record-detail"><dl>{def.columns.map(k=><div key={k}><dt>{friendly(k)}</dt><dd>{stringify(row[k])}</dd></div>)}</dl>
 {def.edit&&<details><summary>Edit record</summary><DeskForm area="admin" action="edit" resource={table} fields={editFields(table)} initial={row} base={{id}} onSaved={reload}/></details>}
 {table==="seller_applications"&&<div className="ops-action-row">{row.document_path?<button disabled={busy} onClick={()=>go("document")}>Download document</button>:null}{row.status!=="approved"&&["under_review","approved","rejected"].map(s=><button disabled={busy} key={s} onClick={()=>go("application",{status:s},s==="under_review"?undefined:"Mark this application "+s+"?")}>{friendly(s)}</button>)}</div>}
 {table==="seller_listing_submissions"&&row.status==="pending"&&<div className="ops-action-row"><button disabled={busy} onClick={()=>go("moderate",{approve:true},"Approve and publish this listing?")}>Approve & publish</button><button disabled={busy} onClick={()=>go("moderate",{approve:false},"Reject this listing?")}>Reject</button></div>}
 {table==="inventory"&&<DeskForm area="admin" action="inventory" resource={table} fields={[{name:"change",label:"Packs to add or subtract",type:"number"}]} base={{id}} onSaved={reload} submit="Update inventory"/>}
 {table==="orders"&&next[String(row.status)]&&<DeskForm area="admin" action="fulfil" resource={table} fields={next[String(row.status)]==="shipped"?[{name:"carrier"},{name:"tracking",label:"Tracking number"}]:[]} base={{id,status:next[String(row.status)]}} onSaved={reload} submit={"Mark "+next[String(row.status)]} confirmMessage={"Mark this order "+next[String(row.status)]+"?"}/>}
 {def.remove&&<button className="ops-danger" disabled={busy} onClick={()=>go("delete",{},"Permanently remove this record?")}>Delete record</button>}
 {note&&<p role="status">{note}</p>}</div>;
}
export default function AdminRecords(){
 const [table,setTable]=useState("orders"),[draft,setDraft]=useState(""),[q,setQ]=useState(""),[filter,setFilter]=useState(""),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
 const [result,setResult]=useState<{rows:Item[],total:number}|null>(null),[error,setError]=useState("");
 const def=resources[table],reload=()=>setRevision(n=>n+1);
 useEffect(()=>{
 const ctrl=new AbortController();const load=async()=>{
  try{const qp=new URLSearchParams({resource:table,q,filter,page:String(page)});const r=await fetch("/api/operations/manage?"+qp,{signal:ctrl.signal}),d=await r.json();
   if(!r.ok)throw new Error(d.error);setResult(d);setError("");
  }catch(e){if(!ctrl.signal.aborted){setError(e instanceof Error?e.message:"Records could not be loaded.");setResult(null);}}
 };void load();return ()=>ctrl.abort();
 },[table,q,filter,page,revision]);
 function move(n:number){setResult(null);setError("");setPage(n);}
 return <section className="ops-section ops-admin-records"><div className="ops-controls"><label>Manage<select value={table} onChange={e=>{setTable(e.target.value);setQ("");setDraft("");setFilter("");move(1);}}>{Object.entries(resources).map(([key,r])=><option key={key} value={key}>{r.label}</option>)}</select></label>
 {def.search&&<form onSubmit={e=>{e.preventDefault();if(q!==draft){setQ(draft);move(1);}else reload();}}><label>Search by {friendly(def.search).toLowerCase()}<span className="ops-search"><input value={draft} onChange={e=>setDraft(e.target.value)}/><button aria-label="Search records"><Search size={16}/></button></span></label></form>}
 {def.filter&&<label>Filter by {def.filter}<select value={filter} onChange={e=>{setFilter(e.target.value);move(1);}}><option value="">All</option>{def.statuses?.map(s=><option key={s} value={s}>{friendly(s)}</option>)}</select></label>}</div>
 <h2>{def.label}</h2>
  {table==="delivery_coverage"&&<p>Set a PIN-specific delivery estimate here to override the India-wide estimate. Count days from order placement, including packing time.</p>}
 {table==="product_images"&&<PhotoUpload/>}
 {def.create&&<details key={table+"create"}><summary>Create record</summary><DeskForm area="admin" action="create" resource={table} fields={editFields(table)} submit="Create record" onSaved={reload}/></details>}
 {error?<p role="alert">{error} <button onClick={reload}>Retry</button></p>:result===null?<p role="status">Loading records…</p>:<><p>{result.total} {result.total===1?"record":"records"}</p>{result.rows.length===0?<p>No matching records.</p>:result.rows.map(row=><details className="ops-record" key={table+String(row[def.primary||"id"])}><summary><span>{String(row.name||row.company||row.subject||row.email||row.code||row.pin||row.label||row.key||row.alt||row.body||row[def.primary||"id"])}</span><small>{row.status||row.delivery?friendly(String(row.status||row.delivery)):row.stock!==undefined?String(row.stock)+" packs":""}</small></summary><RecordDetail table={table} row={row} reload={reload}/></details>)}
 <nav aria-label="Record pages" className="ops-pagination"><button disabled={page<=1} aria-label="Previous page" onClick={()=>move(page-1)}><ArrowLeft size={16}/></button><span>Page {page} of {Math.max(1,Math.ceil(result.total/20))}</span><button disabled={page*20>=result.total} aria-label="Next page" onClick={()=>move(page+1)}><ArrowRight size={16}/></button></nav></>}</section>;
}
