import { sourceCountSchema } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { JobError, startJob } from "@/lib/research/jobs";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "campaign-source", max: 10, windowMs: 600_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const parsed = await parseBody(req, sourceCountSchema);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const job = await startJob(id, user.id, {
      phase: "search", requested: Math.min(parsed.data.count ?? 10, 75), researchAfter: parsed.data.researchAfter,
    });
    return NextResponse.json({ job }, { status: 202 });
  } catch (err) {
    if (err instanceof JobError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Could not start lead search." }, { status: 503 });
  }
}
