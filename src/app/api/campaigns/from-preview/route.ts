import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { verifyResearchHandoff } from "@/lib/research-handoff-server";
import { logAudit, AUDIT } from "@/lib/audit";

const input = z.object({ token: z.string().min(1).max(32000) });

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const blocked = guard(req, { name: "campaign-from-preview", max: 20, windowMs: 60000, userId: user.id, scope: "user" });
  if (blocked) return blocked;

  const parsed = await parseBody(req, input);
  const secret = process.env.SESSION_SECRET;
  const snapshot = parsed.ok && secret ? verifyResearchHandoff(parsed.data.token, secret) : null;
  if (!snapshot) {
    return NextResponse.json({ error: "This research preview has expired. Run a fresh preview to continue." }, { status: 400 });
  }

  const id = createHash("sha256").update(JSON.stringify([user.id, snapshot.id])).digest("hex");
  const { brief, result } = snapshot;
  try {
    const saved = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${membership.account.id} FOR UPDATE`;
      const existing = await tx.campaign.findFirst({ where: { id, userId: user.id }, select: { id: true } });
      if (existing) return { created: false, campaign: existing };
      const count = await tx.campaign.count({ where: { accountId: membership.account.id, status: { not: "archived" }, isSample: false } });
      if (membership.plan !== "unlimited" && count >= membership.limits.campaigns) return null;
      const prospect = result.kind === "prospect" ? result : null;
      const campaign = await tx.campaign.create({
        data: {
          id,
          userId: user.id,
          accountId: membership.account.id,
          name: "First prospect search",
          brief,
          previewEvidenceJson: result.kind === "empty" ? null : JSON.stringify({ excerpt: result.excerpt, source: result.source }),
          ...(prospect ? {
            sourceMix: "ai",
            prospects: { create: [prospect, ...(prospect.additional ?? [])].filter(person => person.kind === "prospect").map(prospect => ({
              name: prospect.name,
              title: prospect.role,
              company: prospect.company,
              evidence: prospect.excerpt,
              sourceUrl: prospect.source.url,
              notes: "Possible fit: " + prospect.fit + (prospect.evidence ?? []).map(e => "\n" + e.quote + " " + e.url).join("") + (prospect.opener ? "\nSuggested opener: " + prospect.opener : ""),
              source: "ai",
            })) },
          } : {}),
        },
        select: { id: true },
      });
      return { created: true, campaign };
    }, { isolationLevel: "Serializable" });

    if (!saved) {
      return NextResponse.json({ error: `Your ${membership.plan} plan allows ${membership.limits.campaigns} active campaigns. Archive a campaign to save this preview.`, upgrade: true }, { status: 402 });
    }
    if (saved.created) await logAudit(user.id, AUDIT.CAMPAIGN_CREATED, "First prospect search", req);
    return NextResponse.json({ campaign: saved.campaign });
  } catch (error) {
    console.error("Research campaign save failed", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "Could not save the campaign. Try again to resume this preview." }, { status: 503 });
  }
}
