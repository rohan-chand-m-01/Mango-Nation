import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { serviceClient } from "./auth";

const localRoot = path.resolve(process.env.MANGO_DATA_DIR || ".mango-data","operations");
const digest = (key:string) => createHash("sha256").update(key).digest("hex");
const isExisting = (error:unknown) => (error as NodeJS.ErrnoException)?.code === "EEXIST";
export class ApiError extends Error { constructor(public status:number, message:string){super(message);} }
function allowLocal() {
  if (process.env.NODE_ENV==="production" && process.env.MANGO_LOCAL_SANDBOX!=="true")
    throw new ApiError(503,"This service is awaiting store configuration.");
}

export async function limit(request:Request,scope:string,max=8,seconds=600,extra="") {
  const forwarded = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const bucket = Math.floor(Date.now()/1000/seconds);
  const key = digest([scope,forwarded,extra,bucket].join("|"));
  const db = serviceClient();
  if (db) {
    const {data,error} = await db.rpc("take_request_slot",{p_key:key,p_limit:max,p_seconds:seconds});
    if (error) throw new ApiError(503,"Please try again in a moment.");
    if (!data) throw new ApiError(429,"Too many attempts. Please try again later.");
    return;
  }
  allowLocal();
  const dir = path.join(localRoot,"limits",String(bucket),key);
  await mkdir(dir,{recursive:true});
  for(let slot=0;slot<max;slot++) {
    try { const file=await open(path.join(dir,String(slot)),"wx"); await file.close(); return; }
    catch(error) { if (!isExisting(error)) throw error; }
  }
  throw new ApiError(429,"Too many attempts. Please try again later.");
}

export async function saveSubmission(table:"newsletter_subscriptions"|"seller_applications"|"bulk_enquiries"|"support_requests",record:Record<string,unknown>,attachment?:File) {
  const id=randomUUID(), db=serviceClient();
  let docPath:string|undefined;
  let buffer:Buffer|undefined;
  if (attachment?.size) {
    if(attachment.size>2*1024*1024) throw new ApiError(400,"Upload a PDF under 2 MB.");
    buffer=Buffer.from(await attachment.arrayBuffer());
    if(buffer.subarray(0,5).toString("ascii")!=="%PDF-" || !buffer.subarray(-1024).includes("%%EOF")) throw new ApiError(400,"Please upload a valid PDF.");
    docPath=id+"/document.pdf";
  }
  const payload={...record,id,...(docPath?{document_path:docPath}:{})};
  if (db) {
    if(docPath && buffer) {
      const {error}=await db.storage.from("seller-documents").upload(docPath,buffer,{contentType:"application/pdf",upsert:false});
      if(error) throw new ApiError(503,"Your document could not be saved.");
    }
    const {error}=await db.from(table).insert(payload);
    if (error && !(table==="newsletter_subscriptions" && error.code==="23505")) {
      if(docPath) await db.storage.from("seller-documents").remove([docPath]);
      throw new ApiError(503,"Your submission could not be saved. Please try again.");
    }
    return;
  }
  allowLocal();
  const dir=path.join(localRoot,table);
  await mkdir(dir,{recursive:true});
  const base=table==="newsletter_subscriptions"?digest(String(record.email)):id;
  const file=path.join(dir,base+".json");
  if(buffer) await writeFile(path.join(dir,id+".pdf"),buffer,{flag:"wx",mode:0o600});
  try { await writeFile(file,JSON.stringify({...payload,created_at:new Date().toISOString()}),{flag:"wx",mode:0o600}); }
  catch(error) {
    if(buffer) await unlink(path.join(dir,id+".pdf")).catch(()=>{});
    if (!isExisting(error) || table!=="newsletter_subscriptions") throw error;
  }
}
