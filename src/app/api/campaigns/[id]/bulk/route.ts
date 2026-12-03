import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { bulkSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  archived: "Archived",
};

/**
 * Bulk prospect operations for a campaign.
 * - status: bulk status change (records timeline events)
 * - delete: permanently remove leads
 * - research: reset leads to "new" so the AI research loop picks them up again
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "campaign-bulk", max: 30, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const parsed = await parseBody(req, bulkSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { action, ids, status } = parsed.data;
  if (action === "status" && !status) {
    return NextResponse.json({ error: "A status is required for this action." }, { status: 400 });
  }

  try {
    // Ownership is enforced by scoping every mutation to this campaign.
    const owned = await db.prospect.findMany({
      where: { id: { in: ids }, campaignId: id },
      select: { id: true, name: true, status: true },
    });
    if (owned.length === 0) {
      return NextResponse.json({ error: "No matching leads in this campaign." }, { status: 404 });
    }

    let affected = 0;

    if (action === "status" && status) {
      const data: { status: string; contactedAt?: Date } = { status };
      if (status === "contacted") data.contactedAt = new Date();
      const res = await db.prospect.updateMany({
        where: { id: { in: owned.map((p) => p.id) } },
        data,
      });
      affected = res.count;
      for (const p of owned) {
        if (p.status !== status) {
          await logActivity(p.id, id, user.id, "status", `Status changed ${STATUS_LABELS[p.status] || p.status} → ${STATUS_LABELS[status]} (bulk action)`);
        }
      }
    } else if (action === "delete") {
      const res = await db.prospect.deleteMany({
        where: { id: { in: owned.map((p) => p.id) } },
      });
      affected = res.count;
    } else if (action === "research") {
      const res = await db.prospect.updateMany({
        where: { id: { in: owned.map((p) => p.id) } },
        data: { status: "new" },
      });
      affected = res.count;
      for (const p of owned) {
        await logActivity(p.id, id, user.id, "queued", "Queued for AI research (bulk action)");
      }
    }

    const detailMap = {
      status: `bulk status → ${status} (${affected} leads)`,
      delete: `bulk delete (${affected} leads)`,
      research: `bulk re-research queue (${affected} leads)`,
    } as const;
    await logAudit(user.id, AUDIT.CAMPAIGN_BULK_ACTION, `${campaign.name}: ${detailMap[action]}`, req);

    return NextResponse.json({ affected, action });
  } catch (err) {
    console.error("bulk action error", err);
    return NextResponse.json({ error: "Bulk action failed." }, { status: 500 });
  }
}
