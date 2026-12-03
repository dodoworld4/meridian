import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { importSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // 10 imports per 10 minutes per user
  const limited = guard(req, { name: "campaign-import", max: 10, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  try {
    const parsed = await parseBody(req, importSchema);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const rows = parsed.data.rows;
    const plan = getPlan(user.plan);
    const capped = rows.slice(0, plan.csvLeadsPerCampaign);

    const existing = await db.prospect.findMany({
      where: { campaignId: id },
      select: { name: true, company: true, email: true },
    });
    const keys = new Set(existing.map((p) => `${p.name}|${p.company}`.toLowerCase().trim()));
    const emails = new Set(existing.map((p) => (p.email || "").toLowerCase().trim()).filter(Boolean));

    let inserted = 0;
    let duplicates = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const row of capped) {
      const name = row.name;
      const company = row.company || null;
      if (!name && !company) {
        skipped++;
        continue;
      }
      if (!name) {
        errors.push(`Row without a prospect name (company: ${company || "unknown"}) was skipped.`);
        skipped++;
        continue;
      }
      const email = row.email || null;
      // Dedupe by name+company OR by email when both sides have one
      const key = `${name}|${company || ""}`.toLowerCase();
      const emailKey = email ? email.toLowerCase() : "";
      if (keys.has(key) || (emailKey && emails.has(emailKey))) {
        duplicates++;
        continue;
      }
      keys.add(key);
      if (emailKey) emails.add(emailKey);
      const prospect = await db.prospect.create({
        data: {
          campaignId: id,
          name: name.slice(0, 120),
          company: company?.slice(0, 160) || null,
          title: row.title?.slice(0, 160) || null,
          email: email?.slice(0, 160) || null,
          phone: row.phone?.slice(0, 60) || null,
          location: row.location?.slice(0, 120) || null,
          industry: row.industry?.slice(0, 120) || null,
          companySize: row.companySize?.slice(0, 60) || null,
          website: row.website?.slice(0, 200) || null,
          linkedinUrl: row.linkedinUrl?.slice(0, 300) || null,
          source: "csv",
          status: "new",
        },
      });
      await logActivity(prospect.id, id, user.id, "created", `Imported from CSV/Excel`);
      inserted++;
    }

    const mix = campaign.sourceMix ? (campaign.sourceMix.includes("csv") ? campaign.sourceMix : `${campaign.sourceMix}, csv`) : "csv";
    await db.campaign.update({
      where: { id },
      data: { sourceMix: mix, status: campaign.status === "draft" ? "active" : campaign.status },
    });
    await logAudit(user.id, AUDIT.CAMPAIGN_IMPORTED, `${campaign.name}: ${inserted} added, ${duplicates} duplicates`, req);

    return NextResponse.json({ inserted, duplicates, skipped, truncated: Math.max(rows.length - capped.length, 0), errors: errors.slice(0, 5) });
  } catch (err) {
    console.error("import error", err);
    return NextResponse.json({ error: "Import failed. Please check the file format." }, { status: 500 });
  }
}
