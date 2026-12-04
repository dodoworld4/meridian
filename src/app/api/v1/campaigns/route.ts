import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey, apiUnauthorized } from "@/lib/api-key-auth";
import { getPlan } from "@/lib/plans";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req); if (!auth) return apiUnauthorized();
  const campaigns = await db.campaign.findMany({ where: { userId: auth.user.id }, orderBy: { updatedAt: "desc" }, include: { _count: { select: { prospects: true } } } });
  return NextResponse.json({ campaigns: campaigns.map(c => ({ id:c.id,name:c.name,brief:c.brief,status:c.status,icp: c.icpJson ? JSON.parse(c.icpJson) : null,prospectCount:c._count.prospects })) });
}
export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req); if (!auth) return apiUnauthorized();
  let body: any; try { body = await req.json(); } catch { return NextResponse.json({error:"Invalid JSON."},{status:400}); }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const brief = typeof body.brief === "string" ? body.brief.trim() : "";
  if (!name || name.length > 120 || !brief) return NextResponse.json({error:"Provide a campaign name (max 120 characters) and brief."},{status:400});
  const plan = getPlan(auth.user.plan);
  const count = await db.campaign.count({where:{userId:auth.user.id,status:{not:"archived"}}});
  if (count >= plan.campaigns) return NextResponse.json({error:"Campaign plan limit reached.",code:"plan_limit"},{status:402});
  const campaign = await db.campaign.create({data:{userId:auth.user.id,name,brief}});
  return NextResponse.json({campaign}, {status:201});
}
