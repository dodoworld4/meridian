import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {authenticateApiKey,apiUnauthorized,ownedCampaign} from "@/lib/api-key-auth";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 const requestedStatus=req.nextUrl.searchParams.get("status");
 const status=requestedStatus==="open"||requestedStatus==="completed"?requestedStatus:undefined;
 const tasks=await db.task.findMany({where:{userId:auth.user.id,...(status?{status}:{})},orderBy:{createdAt:"desc"},take:100});
 return NextResponse.json({tasks});
}
export async function POST(req:NextRequest){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const title=typeof body.title==="string"?body.title.trim():"";
 if(!title||title.length>180)return NextResponse.json({error:"Task title is required (max 180 characters)."},{status:400});
 if(body.campaignId){const campaign=await ownedCampaign(auth.user.id,String(body.campaignId));if(!campaign)return NextResponse.json({error:"Campaign not found."},{status:404});}
 const task=await db.task.create({data:{userId:auth.user.id,campaignId:body.campaignId||null,title,description:typeof body.description==="string"?body.description.slice(0,3000):null}});
 return NextResponse.json({task},{status:201});
}
