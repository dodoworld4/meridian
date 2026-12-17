import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey,apiUnauthorized,ownedProspect } from "@/lib/api-key-auth";
import { accountForUser, reserveBrief, releaseBrief } from "@/lib/account";
export const runtime="nodejs";
export async function PUT(req:NextRequest,{params}:{params:Promise<{prospectId:string}>}){
 const auth=await authenticateApiKey(req);if(!auth)return apiUnauthorized();
 const membership=await accountForUser(auth.user.id);if(!membership)return apiUnauthorized();
 const {prospectId}=await params;const prospect=await ownedProspect(auth.user.id,prospectId);
 if(!prospect)return NextResponse.json({error:"Prospect not found."},{status:404});
 let brief:any;try{brief=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 if(!brief||typeof brief!=="object"||Array.isArray(brief))return NextResponse.json({error:"Brief must be a JSON object."},{status:400});
 const sources=Array.isArray(brief.sources)?brief.sources:[];
 for(const s of sources){try{const u=new URL(s.url);if(!["http:","https:"].includes(u.protocol))throw 0;}catch{return NextResponse.json({error:"Every source needs a valid HTTP(S) URL."},{status:400})}}
 const reserved=await reserveBrief(membership.account.id);if(!reserved.ok)return NextResponse.json({error:reserved.reason,code:"plan_limit"},{status:402});
 const score=Number.isFinite(brief.score)?Math.max(0,Math.min(100,Math.round(brief.score))):prospect.score;
 let updated;try{updated=await db.prospect.update({where:{id:prospectId},data:{briefJson:JSON.stringify(brief),score,tier:score>=75?"hot":score>=45?"warm":"cold",status:"researched"}});}catch(error){await releaseBrief(membership.account.id,reserved.month!);throw error;}
 return NextResponse.json({prospect:updated,brief});
}
