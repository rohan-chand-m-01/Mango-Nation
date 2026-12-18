"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { newsletter } from "@/lib/operations/validation";
import "./operations.css";
export default function Newsletter(){
 const {register,handleSubmit,formState:{errors,isSubmitting}}=useForm({resolver:zodResolver(newsletter)});
 const [message,setMessage]=useState(""),[done,setDone]=useState(false);
 return <form className="orchard-newsletter" onSubmit={handleSubmit(async values=>{
   setMessage("");
   try{const r=await fetch("/api/operations/public/newsletter",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});const d=await r.json();if(!r.ok)throw new Error(d.error);setDone(true);setMessage("You’re on the list. Look out for news from the orchard.");}
   catch(e){setMessage(e instanceof Error?e.message:"Please try again.");}
 })}>
 {done?<p role="status">{message}</p>:<><div className="newsletter-line"><input aria-label="Email address for orchard updates" type="email" placeholder="Your email address" autoComplete="email" required {...register("email")}/><button type="submit" aria-label="Subscribe to orchard updates" disabled={isSubmitting}><ArrowUpRight size={22}/></button></div><label className="newsletter-consent"><input type="checkbox" {...register("consent")}/> I agree to receive seasonal emails from Mango Nation.</label><p className="ops-status" role="status">{errors.email?.message || errors.consent?.message || message}</p></>}
 </form>
}
