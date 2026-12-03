import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

/** CSV cells that could be interpreted as formulas by spreadsheet apps. */
function sanitizeCell(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function csvEscape(value: string): string {
  const safe = sanitizeCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Server-side CSV export with formula-injection sanitization.
 * Exporting is a data-egress event, so it is rate limited and audited.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "campaign-export", max: 20, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const prospects = await db.prospect.findMany({
    where: { campaignId: id },
    orderBy: [{ score: "desc" }, { createdAt: "asc" }],
  });

  const header = [
    "Prospect Name", "Company Name", "Title", "Email", "Phone", "Location", "Industry",
    "Company Size", "Website", "LinkedIn", "Priority Score", "Tier", "Status",
    "Why Call Now", "Source", "Added",
  ];

  const lines = [header.map(csvEscape).join(",")];
  for (const p of prospects) {
    let whyCallNow = "";
    if (p.briefJson) {
      try {
        whyCallNow = (JSON.parse(p.briefJson) as { whyCallNow?: string }).whyCallNow || "";
      } catch {
        whyCallNow = "";
      }
    }
    const row = [
      p.name || "",
      p.company || "",
      p.title || "",
      p.email || "",
      p.phone || "",
      p.location || "",
      p.industry || "",
      p.companySize || "",
      p.website || "",
      p.linkedinUrl || "",
      String(p.score || 0),
      (p.tier || "").toUpperCase(),
      p.status || "",
      whyCallNow.replace(/[\r\n]+/g, " "),
      p.source || "",
      p.createdAt ? p.createdAt.toISOString().slice(0, 10) : "",
    ];
    lines.push(row.map(csvEscape).join(","));
  }

  const slug = campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "campaign";
  await logAudit(user.id, AUDIT.CAMPAIGN_EXPORTED, `${campaign.name}: ${prospects.length} leads`, req);

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="meridian-${slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
