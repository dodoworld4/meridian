import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey,apiUnauthorized,ownedProspect } from "@/lib/api-key-auth";
export const runtime="nodejs";
export async function POST(req:NextRequest,{params}:{params:Promise<{prospectId:string}>}){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 const {prospectId}=await params;const prospect=await ownedProspect(auth.user.id,prospectId);
 if(!prospect)return NextResponse.json({error:"Prospect not found."},{status:404});
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 if(typeof body.subject!=="string"||!body.subject.trim()||typeof body.body!=="string"||!body.body.trim())return NextResponse.json({error:"Subject and body are required."},{status:400});
 const draft=await db.outreach.create({data:{userId:auth.user.id,campaignId:prospect.campaignId,prospectId,subject:body.subject.trim().slice(0,200),body:body.body.trim().slice(0,12000),status:"pending"}});
 return NextResponse.json({draft,message:"Saved for human review. Meridian has not sent this email."},{status:201});
}
