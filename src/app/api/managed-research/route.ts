import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { AUDIT, logAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";

const requestSchema = z.object({
  id: z.uuid(),
  offer: z.enum(["sample", "pilot"]),
  email: z.string().trim().max(254).email().transform((email) => email.toLowerCase()),
  company: z.string().trim().min(2).max(120),
  product: z.string().trim().min(10).max(1500),
  audience: z.string().trim().min(10).max(1500),
  website: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  if (!process.env.MANAGED_RESEARCH_OPERATOR_ID) {
    return NextResponse.json({ error: "Research requests are temporarily unavailable." }, { status: 503 });
  }
  const limited = guard(req, { name: "managed-research-request", max: 5, windowMs: 60_000 });
  if (limited) return limited;
  const parsed = await parseBody(req, requestSchema);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { website, ...request } = parsed.data;
  if (request.offer === "pilot") {
    return NextResponse.json({ error: "New paid research requests are closed. You can request a free sample." }, { status: 409 });
  }
  if (website) return NextResponse.json({ reference: request.id });
  let saved;
  try {
    if (!(await db.managedResearchOrder.createMany({ data: [request], skipDuplicates: true })).count) {
      saved = await db.managedResearchOrder.findUnique({ where: { id: request.id } });
    } else {
      const user = await getSessionUser(req).catch(() => null);
      await logAudit(user?.id, AUDIT.MANAGED_RESEARCH_REQUEST, undefined, req);
      return NextResponse.json({ reference: request.id }, { status: 201 });
    }
  } catch (err) {
    console.error("Managed research intake failed", err instanceof Error ? err.name : "Unknown error");
    return NextResponse.json({ error: "Could not save your request. Please try again." }, { status: 503 });
  }
  if (!saved || saved.email !== request.email || saved.offer !== request.offer ||
      saved.company !== request.company || saved.product !== request.product ||
      saved.audience !== request.audience) {
    return NextResponse.json({ error: "This reference is already in use. Reload to start a new request." }, { status: 409 });
  }
  return NextResponse.json({ reference: saved.id });
}
