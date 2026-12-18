"use client";
import { useState } from "react";
export default function PhotoUpload(){
 const [url,setUrl]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 return <details><summary>Upload a product photograph</summary><form className="ops-stack" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");setUrl("");try{const r=await fetch("/api/operations/photo",{method:"POST",body:new FormData(e.currentTarget)}),d=await r.json();if(!r.ok)throw new Error(d.error);setUrl(d.url);}catch(err){setError(err instanceof Error?err.message:"Upload failed.");}finally{setBusy(false);}}}><label>Photograph · up to 5 MB<input type="file" name="photo" accept="image/webp,image/jpeg,image/png,image/avif" required/></label><button className="ops-button ops-small" disabled={busy}>{busy?"Uploading…":"Upload photograph"}</button>{url&&<label>Copy this URL into your product image field<input readOnly value={url} onFocus={e=>e.target.select()}/></label>}{error&&<p role="alert">{error}</p>}</form></details>;
}
