import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountForUser } from "@/lib/account";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { publicWebsite, websiteIcp, WebsiteContentError } from "@/lib/campaign-intelligence-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Only an account admin can analyze a website." }, { status: 403 });
  if (!membership.active) return NextResponse.json({ error: "Activate your plan or enter your ICP manually." }, { status: 402 });
  const limited = guard(req, { name: "website-icp", max: 6, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const body = await parseBody(req, z.object({ website: z.string().trim().min(3).max(400) }));
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: 400 });
  const website = publicWebsite(body.data.website);
  if (!website) return NextResponse.json({ error: "Enter a public company website, such as example.com." }, { status: 400 });
  try {
    return NextResponse.json({ icp: await websiteIcp(website, req.headers) });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof WebsiteContentError ? error.message : "Website analysis is unavailable. Retry or enter your ICP manually.",
    }, { status: error instanceof WebsiteContentError ? 422 : 502 });
  }
}
