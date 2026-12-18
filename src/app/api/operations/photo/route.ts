import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { getIdentity,serviceClient } from "@/lib/operations/auth";
import { requiresAdminMfa } from "@/lib/operations/access";
import { checkOrigin,failure,reply } from "@/lib/operations/http";
import { ApiError,limit } from "@/lib/operations/persistence";
export async function POST(request:Request){
 try{checkOrigin(request);const u=await getIdentity();
 if(!u||!u.roles.some(r=>r==="admin"||r==="seller"))throw new ApiError(403,"An approved marketplace account is required.");
 if(requiresAdminMfa(u.roles,u.aal))throw new ApiError(403,"Complete administrator two-step verification to upload store photographs.");
 await limit(request,"photo",12,600,u.id);
 const length=Number(request.headers.get("content-length")||0);
 if(!length||length>5_300_000)throw new ApiError(413,"Upload a photograph under 5 MB.");
 const form=await request.formData(),f=form.get("photo");
 if(!(f instanceof File)||f.size>5*1024*1024||!f.size)throw new ApiError(400,"Select a JPEG, PNG, AVIF or WebP photograph under 5 MB.");
 let output:Buffer;
 try{const source=sharp(Buffer.from(await f.arrayBuffer()),{limitInputPixels:24000000,failOn:"error"});const meta=await source.metadata();
 if(!["jpeg","png","webp","heif","avif"].includes(meta.format??""))throw new Error();
 output=await source.rotate().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true}).webp({quality:85}).toBuffer();}
 catch{throw new ApiError(400,"The photograph could not be read.");}
 const bucket=serviceClient()!.storage.from("product-images"),key=u.id+"/"+randomUUID()+".webp";
 const {error}=await bucket.upload(key,output,{contentType:"image/webp",upsert:false});
 if(error)throw new ApiError(503,"Upload failed. Please try again.");
 return reply({url:bucket.getPublicUrl(key).data.publicUrl},201);
 }catch(e){return failure(e);}
}
