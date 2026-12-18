import { revalidateTag } from "next/cache";
import { authorize,mutateAccount,mutateAdmin,mutateSeller } from "@/lib/operations/actions";
import { checkOrigin,failure,readJson,reply } from "@/lib/operations/http";
import { ApiError,limit } from "@/lib/operations/persistence";
import { resources } from "@/lib/operations/resources";
import { z } from "zod";
export async function POST(request:Request){
 try{checkOrigin(request);const raw=await readJson(request),{area,action,args,resource}=z.object({area:z.enum(["admin","seller","account"]),action:z.string(),args:z.record(z.string(),z.unknown()),resource:z.string().optional()}).parse(raw);
 const {user}=await authorize(area);await limit(request,"manage",80,60,user.id);
 const data=area==="admin"?await mutateAdmin(resource||"",action,args):area==="seller"?await mutateSeller(action,args):await mutateAccount(action,args);
 if(area==="admin"){
   revalidateTag("catalog",{expire:0});
   revalidateTag("storefront",{expire:0});
 }else if(area==="seller"&&action==="inventory")revalidateTag("catalog",{expire:0});
 return reply(data||{ok:true});
 }catch(e){return failure(e);}
}
export async function GET(request:Request){
 try{const {db}=await authorize("admin"),p=new URL(request.url).searchParams,table=p.get("resource")||"",r=Object.hasOwn(resources,table)?resources[table]:null;
 if(!r)throw new ApiError(404,"Unknown section.");
 const page=z.coerce.number().int().min(1).max(100000).parse(p.get("page")||1),query=(p.get("q")||"").trim().slice(0,160),filter=p.get("filter")||"";
 let op=db.from(table).select(r.columns.join(","),{count:"exact"}).order(r.columns.includes("created_at")?"created_at":r.primary||"id",{ascending:!r.columns.includes("created_at")});
 if(r.search&&query)op=op.ilike(r.search,"%"+query.replace(/[\\%_]/g,"\\$&")+"%");
 if(filter&&r.filter&&r.statuses?.includes(filter))op=op.eq(r.filter,filter);
 const {data,error,count}=await op.range((page-1)*20,page*20-1);
 if(error)throw new ApiError(503,"Records could not be loaded.");
 return reply({rows:data,total:count??0});
 }catch(e){return failure(e);}
}
