import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/origin";
import { z } from "zod";
import { ApiError } from "./persistence";

export function checkOrigin(request:Request) {
  if(!isSameOrigin(request)) throw new ApiError(403,"This request could not be verified.");
}
export async function readJson(request:Request,limit=64000):Promise<Record<string,unknown>> {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new ApiError(415,"Send a JSON request.");
  const text=await boundedText(request,limit);
  try{return z.record(z.string(),z.unknown()).parse(JSON.parse(text));}catch{throw new ApiError(400,"Check the submitted fields.");}
}
async function boundedText(request:Request,max:number) {
  const reader=request.body?.getReader(), decoder=new TextDecoder();
  if(!reader) throw new ApiError(400,"The request is empty.");
  let text="",size=0;
  for(;;) {
    const {value,done}=await reader.read(); if(done)break;
    size+=value.byteLength;if(size>max){await reader.cancel();throw new ApiError(413,"This request is too large.");}
    text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
}
export const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export function failure(error:unknown) {
  if(error instanceof ApiError) return reply({error:error.message},error.status);
  if(error instanceof z.ZodError) return reply({error:error.issues[0]?.message || "Check your entries."},400);
  console.error("Mango Nation operations request failed",error instanceof Error?error.name:"unknown");
  return reply({error:"We couldn’t complete this request. Please try again."},500);
}
