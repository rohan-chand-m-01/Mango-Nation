import { createServerClient } from "@supabase/ssr";
import { NextRequest,NextResponse } from "next/server";
export async function proxy(request:NextRequest){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response=NextResponse.next({request});
  if(!url || !key)return response;
  const client=createServerClient(url,key,{cookies:{
    getAll:()=>request.cookies.getAll(),
    setAll:entries=>{
      for(const {name,value} of entries)request.cookies.set(name,value);
      response=NextResponse.next({request});
      for(const {name,value,options} of entries)response.cookies.set(name,value,options);
    }
  }});
  await client.auth.getUser();
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
export const config={matcher:["/account/:path*","/seller/:path*","/admin/:path*","/checkout/:path*","/api/operations/:path*","/api/commerce/:path*"]};
