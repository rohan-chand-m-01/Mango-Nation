import { bulk,contact,email,newsletter,seller } from "@/lib/operations/validation";
import { getIdentity,sessionClient } from "@/lib/operations/auth";
import { checkOrigin,failure,readJson,reply } from "@/lib/operations/http";
import { ApiError,limit,saveSubmission } from "@/lib/operations/persistence";
import { z } from "zod";
const mfaBody=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("status")}),
  z.strictObject({action:z.literal("enroll")}),
  z.strictObject({action:z.literal("challenge"),factorId:z.uuid()}),
  z.strictObject({action:z.literal("verify"),factorId:z.uuid(),challengeId:z.uuid(),code:z.string().regex(/^\d{6}$/)}),
]);

async function administerMfa(request:Request){
  const input=mfaBody.parse(await readJson(request));
  const user=await getIdentity();
  if(!user)throw new ApiError(401,"Sign in to continue.");
  if(!user.roles.includes("admin"))throw new ApiError(403,"Administrator access is required.");
  const db=await sessionClient();
  if(!db)throw new ApiError(503,"Two-step verification is unavailable.");
  await limit(request,"admin-mfa-"+input.action,input.action==="verify"?8:30,600,user.id);

  if(input.action==="status"){
    const {data,error}=await db.auth.mfa.listFactors();
    if(error)throw new ApiError(503,"Two-step verification is unavailable.");
    const factor=data.totp.find(item=>item.status==="verified");
    return reply({aal:user.aal,factorId:factor?.id??null});
  }

  if(input.action==="enroll"){
    const {data:factors,error:listError}=await db.auth.mfa.listFactors();
    if(listError)throw new ApiError(503,"Two-step verification is unavailable.");
    if(factors.totp.some(item=>item.status==="verified")&&user.aal!=="aal2")
      throw new ApiError(403,"Use your registered authenticator to continue.");
    for(const factor of factors.all.filter(item=>item.factor_type==="totp"&&item.status==="unverified")){
      const {error}=await db.auth.mfa.unenroll({factorId:factor.id});
      if(error)throw new ApiError(503,"An unfinished authenticator setup could not be replaced.");
    }
    const {data,error}=await db.auth.mfa.enroll({factorType:"totp",friendlyName:"Mango Nation administrator"});
    if(error)throw new ApiError(503,"Authenticator setup could not be started.");
    const qrCode=data.totp.qr_code,secret=data.totp.secret;
    if(!qrCode.startsWith("data:image/svg+xml")||!secret){
      await db.auth.mfa.unenroll({factorId:data.id});
      throw new ApiError(503,"Authenticator setup could not be displayed.");
    }
    const {data:challenge,error:challengeError}=await db.auth.mfa.challenge({factorId:data.id});
    if(challengeError){
      await db.auth.mfa.unenroll({factorId:data.id});
      throw new ApiError(503,"Authenticator setup could not be verified.");
    }
    return reply({factorId:data.id,challengeId:challenge.id,qrCode,secret});
  }

  const {data:factors,error:listError}=await db.auth.mfa.listFactors();
  if(listError)throw new ApiError(503,"Two-step verification is unavailable.");
  const factor=factors.all.find(item=>item.id===input.factorId&&item.factor_type==="totp");
  if(!factor)throw new ApiError(403,"This authenticator does not belong to your account.");

  if(input.action==="challenge"){
    if(factor.status!=="verified")throw new ApiError(403,"This authenticator is not active.");
    const {data,error}=await db.auth.mfa.challenge({factorId:factor.id});
    if(error)throw new ApiError(503,"Authenticator verification could not be started.");
    return reply({challengeId:data.id});
  }

  const {error}=await db.auth.mfa.verify({factorId:factor.id,challengeId:input.challengeId,code:input.code});
  if(error)throw new ApiError(400,"The authenticator code is invalid or has expired.");
  const {data:assurance,error:assuranceError}=await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if(assuranceError||assurance.currentLevel!=="aal2")throw new ApiError(403,"Administrator two-step verification was not completed.");
  return reply({ok:true});
}

export async function POST(request:Request,{params}:{params:Promise<{kind:string}>}) {
  try {
    checkOrigin(request);
    const {kind}=await params;
    if(!["newsletter","bulk","sell","contact","login","verify","logout","mfa"].includes(kind))throw new ApiError(404,"Unknown request.");
    if(kind==="logout"){const db=await sessionClient();const result=await db?.auth.signOut({scope:"local"});if(result?.error)throw new ApiError(503,"Sign-out failed.");return reply({ok:true});}
    if(kind==="mfa")return await administerMfa(request);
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
