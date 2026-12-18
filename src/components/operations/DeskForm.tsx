"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { friendly } from "@/lib/operations/resources";
export type DeskField={name:string,label?:string,type?:"text"|"textarea"|"number"|"select"|"check"|"json"|"multi"|"months"|"email",options?:string[],optional?:boolean};
export type Item=Record<string,unknown>;
export async function perform(area:string,action:string,args:Item,resource?:string){
 const res=await fetch("/api/operations/manage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({area,action,args,resource})});const data=await res.json();if(!res.ok)throw new Error(data.error);return data;
}
export function DeskForm({area,action,fields,initial={},base={},submit="Save changes",resource,onSaved,confirmMessage}:{area:string,action:string,fields:DeskField[],initial?:Item,base?:Item,submit?:string,resource?:string,onSaved?:()=>void,confirmMessage?:string}){
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),router=useRouter();
 return <form className="ops-form ops-desk-form" onSubmit={async e=>{
 e.preventDefault();if(confirmMessage&&!window.confirm(confirmMessage))return;
 setNotice("");setBusy(true);const form=e.currentTarget,fd=new FormData(form),values:Item={};
 try{
 for(const f of fields){
 const v=String(fd.get(f.name)??"");
 values[f.name]=f.type==="check"?fd.has(f.name):f.type==="number"?Number(v):f.type==="json"?JSON.parse(v):f.type==="multi"?v.split(",").map(s=>s.trim()).filter(Boolean):f.type==="months"?v.split(",").map(Number):v.trim();
 if(f.optional&&v===""&&(f.type==="number"||["expires_at","category_id"].includes(f.name)))values[f.name]=null;
 }
 await perform(area,action,area==="admin"&&["edit","create"].includes(action)?{...base,values}:{...base,...values},resource);
 setNotice("Saved.");if(!Object.keys(initial).length)form.reset();onSaved?.();router.refresh();
 }catch(err){setNotice(err instanceof SyntaxError?"Enter valid JSON for this setting.":err instanceof Error?err.message:"Please try again.");}finally{setBusy(false);}
 }}>
 {fields.map(f=>{
 const v=initial[f.name]??"",value=typeof v==="object"?JSON.stringify(v,null,2):String(v);
 return <label key={f.name} className={["textarea","json","multi","months"].includes(f.type||"")?"ops-wide":undefined}><span>{f.label||friendly(f.name)}</span>
 {f.type==="textarea"||f.type==="json"?<textarea name={f.name} rows={f.type==="json"?12:3} defaultValue={value} required={!f.optional}/>:f.type==="select"?<select name={f.name} defaultValue={value} required={!f.optional}><option value="">Select</option>{f.options?.map(o=><option key={o}>{o}</option>)}</select>:f.type==="check"?<input type="checkbox" defaultChecked={Boolean(v)} name={f.name}/>:<input name={f.name} type={f.type==="number"?"number":f.type==="email"?"email":"text"} defaultValue={Array.isArray(v)?v.join(", "):value} required={!f.optional}/>}</label>;
 })}
 <div className="ops-wide"><button className="ops-button ops-small" type="submit" disabled={busy}>{busy?"Saving…":submit}</button> <span className="ops-inline-status" role="status">{notice}</span></div></form>;
}
