import { bulk,contact,email,newsletter,seller } from "@/lib/operations/validation";
import { getIdentity,sessionClient } from "@/lib/operations/auth";
import { checkOrigin,failure,readJson,reply } from "@/lib/operations/http";
import { ApiError,limit,saveSubmission } from "@/lib/operations/persistence";
import { z } from "zod";
export async function POST(request:Request,{params}:{params:Promise<{kind:string}>}) {
  try {
    checkOrigin(request);
    const {kind}=await params;
    if(!["newsletter","bulk","sell","contact","login","verify","logout"].includes(kind))throw new ApiError(404,"Unknown request.");
    if(kind==="logout"){const db=await sessionClient();const result=await db?.auth.signOut({scope:"local"});if(result?.error)throw new ApiError(503,"Sign-out failed.");return reply({ok:true});}
    if(kind==="login"||kind==="verify"){
      const db=await sessionClient();if(!db)throw new ApiError(503,"Email sign-in is available once Supabase is connected.");
      const raw=await readJson(request), address=email.parse(raw.email);
      await limit(request,kind,kind==="login"?5:12);
      await limit(request,kind+"-address",kind==="login"?3:8,600,address);
      const {error}=kind==="login" ? await db.auth.signInWithOtp({email:address}) : await db.auth.verifyOtp({email:address,token:z.string().regex(/^\d{6,10}$/,"Enter the code from your email.").parse(raw.code),type:"email"});
      if(error)throw new ApiError(400,kind==="login"?"The code could not be sent. Please try again later.":"The code is invalid or has expired.");
      return reply({ok:true});
    }
    await limit(request,kind);
    if(kind==="sell"){
      const length=Number(request.headers.get("content-length") || 0);
      if(!length || length>2_200_000)throw new ApiError(413,"The application must fit within 2 MB plus form fields.");
      const form=await request.formData(), data=seller.parse(Object.fromEntries(form)), user=await getIdentity(), doc=form.get("document");
      await saveSubmission("seller_applications",{...data,user_id:user && user.email.toLowerCase()===data.email?user.id:null},doc instanceof File?doc:undefined);
    }else{
      const raw=await readJson(request);
      if(kind==="newsletter")await saveSubmission("newsletter_subscriptions",newsletter.parse(raw));
      if(kind==="bulk")await saveSubmission("bulk_enquiries",bulk.parse(raw));
      if(kind==="contact"){const user=await getIdentity();await saveSubmission("support_requests",{...contact.parse(raw),user_id:user?.id??null});}
    }
    return reply({ok:true},201);
  } catch(error){return failure(error);}
}
