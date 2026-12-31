import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { db } from "@/lib/db";
import { sellerSchema } from "@/lib/seller-knowledge";
import { loadSeller, sellerKey, sellerKind } from "@/lib/seller-knowledge-server";
import { parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";

async function access(req:NextRequest) {
  const user=await getSessionUser(req);
  if(!user)return unauthorized();
  const member=await accountForUser(user.id);
  if(!member || member.role!=="ADMIN" || member.user.blockedAt)
    return NextResponse.json({error:"Workspace admin access required."},{status:403});
  const accountId=member.account.id;
  const campaignId=req.nextUrl.searchParams.get("campaignId") ?? undefined;
  if(campaignId!==undefined && (!campaignId || !await db.campaign.findFirst({
    where:{id:campaignId,accountId},select:{id:true}
  })))return NextResponse.json({error:"Campaign unavailable."},{status:404});
  return {accountId,campaignId,userId:user.id};
}

export async function GET(req:NextRequest) {
  const scope=await access(req);
  if(scope instanceof NextResponse)return scope;
  return NextResponse.json(await loadSeller(scope.accountId,scope.campaignId),{headers:{"Cache-Control":"private, no-store"}});
}

export async function PUT(req:NextRequest) {
  const scope=await access(req);
  if(scope instanceof NextResponse)return scope;
  const {accountId,campaignId,userId}=scope;
  const limited=guard(req,{name:"seller-knowledge",userId,scope:"user",max:30,windowMs:60000});
  if(limited)return limited;
  const parsed=await parseBody(req,sellerSchema.nullable());
  if(!parsed.ok)return NextResponse.json({error:parsed.error},{status:400});
  const id=sellerKey(accountId,campaignId);
  if(parsed.data===null){
    await db.memoryEntry.deleteMany({where:{id,kind:sellerKind}});
  }else{
    const body=JSON.stringify(parsed.data);
    await db.memoryEntry.upsert({where:{id},
      create:{id,userId,campaignId,kind:sellerKind,title:"Seller knowledge",body},
      update:{body,userId},
    });
  }
  return NextResponse.json(await loadSeller(accountId,campaignId));
}
