import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey, apiUnauthorized, ownedCampaign } from "@/lib/api-key-auth";
import { getPlan } from "@/lib/plans";
export const runtime = "nodejs";
export async function GET(req:NextRequest,{params}:{params:Promise<{campaignId:string}>}) {
 const auth=await authenticateApiKey(req); if(!auth)return apiUnauthorized();
 const {campaignId}=await params; const campaign=await ownedCampaign(auth.user.id,campaignId);
 if(!campaign)return NextResponse.json({error:"Campaign not found."},{status:404});
 const prospects=await db.prospect.findMany({where:{campaignId},orderBy:{score:"desc"},take:500});
 return NextResponse.json({prospects});
}
export async function POST(req:NextRequest,{params}:{params:Promise<{campaignId:string}>}) {
 const auth=await authenticateApiKey(req); if(!auth)return apiUnauthorized();
 const {campaignId}=await params; const campaign=await ownedCampaign(auth.user.id,campaignId);
 if(!campaign)return NextResponse.json({error:"Campaign not found."},{status:404});
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 if(!Array.isArray(body.leads)||body.leads.length<1||body.leads.length>25)return NextResponse.json({error:"Submit between 1 and 25 leads per request."},{status:400});
 const plan=getPlan(auth.user.plan);
 const existing=await db.prospect.count({where:{campaignId}});
 const monthStart=new Date();monthStart.setUTCDate(1);monthStart.setUTCHours(0,0,0,0);
 const monthly=await db.prospect.count({where:{campaign:{userId:auth.user.id},createdAt:{gte:monthStart}}});
 const cap=Math.min(plan.aiLeadsPerCampaign-existing,plan.monthlyLeads-monthly);
 let accepted=0;const rejected:{index:number;reason:string}[]=[];
 for(let i=0;i<body.leads.length;i++){
  const lead=body.leads[i];
  if(!lead||typeof lead.name!=="string"||!lead.name.trim()||typeof lead.title!=="string"||!lead.title.trim()||typeof lead.company!=="string"||!lead.company.trim()||typeof lead.website!=="string"||typeof lead.sourceUrl!=="string"||typeof lead.evidence!=="string"||!lead.evidence.trim()){rejected.push({index:i,reason:"Required name, title, company, website, sourceUrl and evidence."});continue;}
  let website:URL,source:URL;try{website=new URL(lead.website);source=new URL(lead.sourceUrl);if(!["http:","https:"].includes(website.protocol)||!["http:","https:"].includes(source.protocol))throw 0;}catch{rejected.push({index:i,reason:"Website and sourceUrl must be valid HTTP(S) URLs."});continue;}
  if(accepted>=Math.max(0,cap)){rejected.push({index:i,reason:"Plan lead limit reached."});continue;}
  const duplicate=await db.prospect.findFirst({where:{campaignId,name:lead.name.trim(),company:lead.company.trim()}});
  if(duplicate){rejected.push({index:i,reason:"Lead already exists in this campaign."});continue;}
  await db.prospect.create({data:{campaignId,name:lead.name.trim().slice(0,160),title:lead.title.trim().slice(0,160),company:lead.company.trim().slice(0,160),website:website.toString(),email:typeof lead.email==="string"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)?lead.email:null,source:"assistant",sourceUrl:source.toString(),evidence:lead.evidence.trim().slice(0,3000)}});
  accepted++;
 }
 return NextResponse.json({accepted,rejected});
}
