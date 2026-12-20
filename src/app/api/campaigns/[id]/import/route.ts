import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { importSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { accountForUser } from "@/lib/account";
import { findTeamDuplicates, loadTeamLeadIndex, type DuplicateCheckRow, type DuplicateHit } from "@/lib/team-pool";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "campaign-import", max: 100, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    const membership = await accountForUser(user.id);
    const campaign = await db.campaign.findUnique({ where: { id } });
    if (!membership || !campaign || (campaign.accountId !== membership.account.id && campaign.userId !== user.id)) {
      return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    }
    const parsed = await parseBody(req, importSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    /* Duplicate protection is team-wide: a lead already owned by any rep in any
       campaign of this account is skipped, not re-created. */
    const index = await loadTeamLeadIndex(membership.account.id);
    const seen = { emails: new Set<string>(), linkedins: new Set<string>(), nameKeys: new Set<string>() };
    const teamDuplicates: DuplicateHit[] = [];
    const remaining = user.account?.plan === "unlimited" ? Number.MAX_SAFE_INTEGER : Math.max(0, getPlan(user.plan).csvLeadsPerCampaign - (await db.prospect.count({ where: { campaignId: id, source: "csv" } })));
    let skipped = 0, truncated = 0;
    const errors: string[] = [];
    const records: (Prisma.ProspectCreateManyInput & { id: string })[] = [];
    for (const [index2, row] of parsed.data.rows.entries()) {
      if (!row.name) {
        skipped++;
        if (errors.length < 5) errors.push("Data row " + (index2 + 1) + " has no prospect name.");
        continue;
      }
      const hits = findTeamDuplicates(index, [row as DuplicateCheckRow], seen);
      if (hits.length) { teamDuplicates.push(...hits); continue; }
      if (records.length >= remaining) { truncated++; continue; }
      records.push({
        id: randomUUID(), campaignId: id, name: row.name, company: row.company || null,
        title: row.title || null, email: row.email || null, phone: row.phone || null,
        location: row.location || null, industry: row.industry || null, companySize: row.companySize || null,
        website: row.website || null, linkedinUrl: row.linkedinUrl || null, source: "csv", status: "new",
      });
    }
    // Bulk inserts avoid a database round trip for every lead and activity event.
    // Keep chunks below database parameter limits, in one transaction for atomicity.
    const operations: Prisma.PrismaPromise<unknown>[] = [];
    for (let i = 0; i < records.length; i += 500) {
      const chunk = records.slice(i, i + 500);
      operations.push(db.prospect.createMany({ data: chunk }));
      operations.push(db.activityEvent.createMany({ data: chunk.map(p => ({
        prospectId: p.id, campaignId: id, userId: user.id, type: "created", message: "Imported from CSV/Excel",
      })) }));
    }
    if (records.length) {
      const mix = campaign.sourceMix ? (campaign.sourceMix.includes("csv") ? campaign.sourceMix : campaign.sourceMix + ", csv") : "csv";
      operations.push(db.campaign.update({ where: { id }, data: { sourceMix: mix, status: campaign.status === "draft" ? "active" : campaign.status } }));
      await db.$transaction(operations);
    }
    await logAudit(user.id, AUDIT.CAMPAIGN_IMPORTED, campaign.name + ": " + records.length + " added, " + teamDuplicates.length + " team duplicates", req);
    return NextResponse.json({
      inserted: records.length,
      insertedIds: records.map(({ id }) => id),
      duplicates: teamDuplicates.length,
      skipped,
      truncated,
      errors,
      teamDuplicates: teamDuplicates.slice(0, 5).map((h) => ({ name: h.name, ownerName: h.ownerName, campaignName: h.campaignName })),
      teamDuplicatesCount: teamDuplicates.length,
    });
  } catch (err) {
    console.error("import error", err);
    return NextResponse.json({ error: "Import could not be saved. Please try again." }, { status: 500 });
  }
}
