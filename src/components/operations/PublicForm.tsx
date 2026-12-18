"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowUpRight,Check } from "lucide-react";
import { bulk,contact,seller } from "@/lib/operations/validation";
import "./operations.css";

type Kind="sell"|"bulk"|"contact";
type FormField={name:string,label:string,type?:string,options?:string[],optional?:boolean,wide?:boolean,placeholder?:string};
const name:FormField={name:"name",label:"Your name"},email:FormField={name:"email",label:"Email address",type:"email"},phone:FormField={name:"phone",label:"Mobile number",type:"tel",placeholder:"10-digit mobile number"};
const fields:Record<Kind,FormField[]>={
 sell:[{...name,label:"Farmer or business name"},email,phone,{name:"location",label:"Farm location",placeholder:"Village or city, state"},{name:"varieties",label:"Varieties you grow",placeholder:"e.g. Alphonso, Kesar",wide:true},{name:"capacity",label:"Estimated supply",placeholder:"e.g. 200 kg per week"},{name:"season",label:"Harvest season",placeholder:"e.g. April to June"},{name:"about",label:"About your farm",type:"textarea",wide:true,optional:true},{name:"document",label:"Supporting document · PDF up to 2 MB",type:"file",wide:true,optional:true}],
 bulk:[name,email,phone,{name:"company",label:"Organisation"},{name:"location",label:"Delivery city and state"},{name:"purpose",label:"Order type",options:["Hospitality","Retail or wholesale","Corporate gifting","Events","Other"]},{name:"quantity",label:"Estimated quantity",placeholder:"e.g. 50 boxes of 3 kg",wide:true},{name:"message",label:"Timing, varieties or packaging requests",type:"textarea",wide:true,optional:true}],
 contact:[name,email,{name:"subject",label:"Subject",wide:true},{name:"message",label:"Your message",type:"textarea",wide:true}]
};
export default function PublicForm({kind}:{kind:Kind}){
 const {register,handleSubmit,formState:{isSubmitting}}=useForm<Record<string,unknown>>();
 const [notice,setNotice]=useState(""),[done,setDone]=useState(false);
 if(done)return <div role="status" className="ops-success"><Check aria-hidden/><h2>{kind==="sell"?"Application received.":kind==="bulk"?"Enquiry received.":"Message received."}</h2><p>{kind==="sell"?"Our team will review your farm details and contact you by email.":"Our team will follow up using the email you shared."}</p></div>;
 return <form className="ops-form" onSubmit={handleSubmit(async raw=>{
 setNotice("");const schema={bulk,sell:seller,contact}[kind],parsed=schema.safeParse(raw);
 if(!parsed.success){setNotice(parsed.error.issues[0].message);return;}
 try{let body:BodyInit,headers:HeadersInit={};
 if(kind==="sell"){const form=new FormData();Object.entries(parsed.data).forEach(([k,v])=>form.set(k,v));const doc=(raw.document as FileList)?.[0];if(doc)form.set("document",doc);body=form;}
 else{body=JSON.stringify(parsed.data);headers={"content-type":"application/json"};}
 const result=await fetch("/api/operations/public/"+kind,{method:"POST",headers,body});const data=await result.json();if(!result.ok)throw new Error(data.error);setDone(true);
 }catch(e){setNotice(e instanceof Error?e.message:"Please try again.");}
 })}>{fields[kind].map(f=><label key={f.name} className={f.wide?"ops-wide":undefined}><span>{f.label}{f.optional && " (optional)"}</span>{f.options?<select {...register(f.name)} required><option value="">Select an option</option>{f.options.map(v=><option key={v}>{v}</option>)}</select>:f.type==="textarea"?<textarea {...register(f.name)} required={!f.optional} rows={4} maxLength={4000}/>:<input {...register(f.name)} type={f.type||"text"} required={!f.optional} accept={f.type==="file"?"application/pdf":undefined} placeholder={f.placeholder} maxLength={f.type==="file"?undefined:1200}/>}</label>)}<div className="ops-wide"><button type="submit" className="ops-button" disabled={isSubmitting}>{isSubmitting?"Sending…":kind==="sell"?"Submit application":kind==="bulk"?"Send bulk enquiry":"Send message"} <ArrowUpRight size={16}/></button></div>{notice&&<p className="ops-wide ops-error" role="alert">{notice}</p>}</form>
}
