import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { importSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

const normalized = (value: string | null | undefined) => (value || "").trim().toLowerCase();
const nameKey = (name: string, company: string | null | undefined) => JSON.stringify([normalized(name), normalized(company)]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "campaign-import", max: 100, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    const membership = await accountForUser(user.id);
    if (!membership) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });
    const campaign = await db.campaign.findUnique({ where: { id } });
    if (!campaign || campaign.accountId !== membership.account.id || membership.role !== "ADMIN") return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    const parsed = await parseBody(req, importSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    // The allowance check and the inserts share one transaction holding a
    // per-campaign advisory lock, so concurrent imports can't both spend the
    // same remaining quota (or both insert the same lead).
    const result = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"campaign-import:" + id}))`;
      const existing = await tx.prospect.findMany({
        where: { campaignId: id },
        select: { name: true, company: true, email: true, source: true },
      });
      const keys = new Set(existing.map(p => nameKey(p.name, p.company)));
      const emails = new Set(existing.map(p => normalized(p.email)).filter(Boolean));
      const remaining = Math.max(0, membership.limits.csvLeadsPerCampaign - existing.filter(p => p.source === "csv").length);
      let duplicates = 0, skipped = 0, truncated = 0;
      const errors: string[] = [];
      const records: (Prisma.ProspectCreateManyInput & { id: string })[] = [];
      for (const [index, row] of parsed.data.rows.entries()) {
        if (!row.name) {
          skipped++;
          if (errors.length < 5) errors.push("Data row " + (index + 1) + " has no prospect name.");
          continue;
        }
        const key = nameKey(row.name, row.company);
        const email = normalized(row.email);
        if (keys.has(key) || (email && emails.has(email))) { duplicates++; continue; }
        if (records.length >= remaining) { truncated++; continue; }
        keys.add(key);
        if (email) emails.add(email);
        records.push({
          id: randomUUID(), campaignId: id, name: row.name, company: row.company || null,
          title: row.title || null, email: row.email || null, phone: row.phone || null,
          location: row.location || null, industry: row.industry || null, companySize: row.companySize || null,
          website: row.website || null, linkedinUrl: row.linkedinUrl || null, source: "csv", status: "new",
        });
      }
      // Bulk inserts avoid a database round trip for every lead and activity event.
      // Keep chunks below database parameter limits.
      if (records.length) {
        for (let i = 0; i < records.length; i += 500) {
          const chunk = records.slice(i, i + 500);
          await tx.prospect.createMany({ data: chunk });
          await tx.activityEvent.createMany({ data: chunk.map(p => ({
            prospectId: p.id, campaignId: id, userId: user.id, type: "created", message: "Imported from CSV/Excel",
          })) });
        }
        const mix = campaign.sourceMix ? (campaign.sourceMix.includes("csv") ? campaign.sourceMix : campaign.sourceMix + ", csv") : "csv";
        await tx.campaign.update({ where: { id }, data: { sourceMix: mix, status: campaign.status === "draft" ? "active" : campaign.status } });
      }
      return { inserted: records.length, insertedIds: records.map(({ id: prospectId }) => prospectId), duplicates, skipped, truncated, errors };
    }, { timeout: 60_000, maxWait: 10_000 });

    await logAudit(user.id, AUDIT.CAMPAIGN_IMPORTED, campaign.name + ": " + result.inserted + " added, " + result.duplicates + " duplicates", req);
    return NextResponse.json(result);
  } catch (err) {
    console.error("import error", err);
    return NextResponse.json({ error: "Import could not be saved. Please try again." }, { status: 500 });
  }
}
