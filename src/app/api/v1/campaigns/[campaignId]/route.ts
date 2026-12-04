import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey, apiUnauthorized, ownedCampaign } from "@/lib/api-key-auth";
export const runtime = "nodejs";
export async function GET(req: NextRequest, {params}:{params:Promise<{campaignId:string}>}) {
 const auth=await authenticateApiKey(req); if(!auth)return apiUnauthorized();
 const {campaignId}=await params; const campaign=await ownedCampaign(auth.user.id,campaignId);
 if(!campaign)return NextResponse.json({error:"Campaign not found."},{status:404});
 return NextResponse.json({campaign:{...campaign,icp:campaign.icpJson?JSON.parse(campaign.icpJson):null}});
}
