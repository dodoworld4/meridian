import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey, apiUnauthorized } from "@/lib/api-key-auth";
import { accountForUser } from "@/lib/account";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req); if (!auth) return apiUnauthorized();
  const membership = await accountForUser(auth.user.id); if (!membership) return apiUnauthorized();
  const campaigns = await db.campaign.findMany({ where: { accountId: membership.account.id }, orderBy: { updatedAt: "desc" }, include: { _count: { select: { prospects: true } } } });
  return NextResponse.json({ campaigns: campaigns.map(c => ({ id:c.id,name:c.name,brief:c.brief,status:c.status,icp: c.icpJson ? JSON.parse(c.icpJson) : null,prospectCount:c._count.prospects })) });
}
export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req); if (!auth) return apiUnauthorized();
  const membership = await accountForUser(auth.user.id); if (!membership) return apiUnauthorized();
  let body: any; try { body = await req.json(); } catch { return NextResponse.json({error:"Invalid JSON."},{status:400}); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const brief = typeof body.brief === "string" ? body.brief.trim() : "";
  if (!name || name.length > 120 || !brief) return NextResponse.json({error:"Provide a campaign name (max 120 characters) and brief."},{status:400});
  const campaign = await db.$transaction(async tx => {await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${membership.account.id} FOR UPDATE`;const count=await tx.campaign.count({where:{accountId:membership.account.id,status:{not:"archived"}}});if(count>=membership.limits.campaigns)return null;return tx.campaign.create({data:{userId:auth.user.id,accountId:membership.account.id,name,brief}});});
  if (!campaign) return NextResponse.json({error:"Campaign plan limit reached.",code:"plan_limit"},{status:402});
  return NextResponse.json({campaign}, {status:201});
}
