import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { csvEscape } from "@/lib/csv";
import { db } from "@/lib/db";
import { isResearchOffer, researchOffers } from "@/lib/managed-research";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";

async function operator(req: NextRequest) {
  const user = await getSessionUser(req);
  return user && !user.isDemo && user.id === process.env.MANAGED_RESEARCH_OPERATOR_ID ? user : null;
}

function problem(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function GET(req: NextRequest) {
  const user = await operator(req);
  if (!user) return unauthorized();
  const orderId = req.nextUrl.searchParams.get("report");
  if (orderId) {
    if (!z.uuid().safeParse(orderId).success) return problem("Report not found.", 404);
    const order = await db.managedResearchOrder.findUnique({ where: { id: orderId }, select: { reportCsv: true } });
    if (!order?.reportCsv) return problem("Report not found.", 404);
    return new NextResponse(order.reportCsv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="meridian-research-${orderId}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const campaignId = req.nextUrl.searchParams.get("campaign");
  if (campaignId) {
    const campaign = await db.campaign.findFirst({
      where: { id: campaignId, userId: user.id },
      select: { prospects: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, company: true, title: true, linkedinUrl: true, sourceUrl: true, evidence: true },
      } },
    });
    if (!campaign) return problem("Campaign not found.", 404);
    return NextResponse.json(campaign, { headers: { "Cache-Control": "no-store" } });
  }

  const [orders, campaigns] = await Promise.all([
    db.managedResearchOrder.findMany({
      orderBy: [{ reviewedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
      take: 100,
      omit: { reportCsv: true, paymentReference: true },
    }),
    db.campaign.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true },
    }),
  ]);
  return NextResponse.json({ orders, campaigns }, { headers: { "Cache-Control": "no-store" } });
}

const publicSource = z.url({ protocol: /^https?$/ });

const reviewSchema = z.object({
  id: z.uuid(),
  campaignId: z.string().min(1).max(80),
  prospects: z.array(z.object({
    id: z.string().min(1).max(80),
    contactUrl: z.string().trim().max(2000).pipe(publicSource),
    email: z.email().max(254).optional(),
    notes: z.string().trim().min(10).max(1500),
    evidence: z.string().trim().min(10).max(1500),
    sourceUrl: z.string().trim().max(2000).pipe(publicSource),
  })).min(3).max(25),
  paymentReference: z.string().trim().max(120).optional(),
  confirmed: z.literal(true),
});

export async function POST(req: NextRequest) {
  const user = await operator(req);
  if (!user) return unauthorized();
  const limited = guard(req, { name: "managed-research-review", max: 20, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;
  const parsed = await parseBody(req, reviewSchema);
  if (!parsed.ok) return problem(parsed.error);
  const { id, campaignId, prospects: selections, paymentReference } = parsed.data;
  const reviewed = new Map(selections.map((prospect) => [prospect.id, prospect]));
  const order = await db.managedResearchOrder.findUnique({ where: { id }, select: { offer: true, reviewedAt: true } });
  if (!order || !isResearchOffer(order.offer)) return problem("Research request not found.", 404);
  if (order.reviewedAt) return problem("This report was already reviewed.", 409);
  const count = researchOffers[order.offer].prospects;
  if (reviewed.size !== count || selections.length !== count) return problem(`Select ${count} prospects.`);
  if (order.offer === "pilot" && !paymentReference) return problem("Enter the reference for the confirmed pilot payment.");

  const prospects = await db.prospect.findMany({
    where: { id: { in: [...reviewed.keys()] }, campaignId, campaign: { userId: user.id } },
    orderBy: [{ company: "asc" }, { id: "asc" }],
    select: { id: true, name: true, title: true, company: true, website: true },
  });
  const identities = new Set(prospects.map((p) => JSON.stringify([
    p.name.trim().toLowerCase().replace(/\s+/g, " "),
    p.company?.trim().toLowerCase().replace(/\s+/g, " "),
  ])));
  if (prospects.length !== count || identities.size !== count ||
      prospects.some((p) => !p.company?.trim() || !p.name.trim() || !p.title?.trim())) {
    return problem("Select distinct named prospects with a role and company from the chosen campaign.");
  }
  const emails = selections.flatMap((p) => p.email ? [p.email.toLowerCase()] : []);
  if (new Set(emails).size !== emails.length) return problem("Use a distinct work email for each prospect.");

  const rows = [["Prospect", "Role", "Company", "Website", "Public contact route", "Verified work email", "Research notes", "Evidence", "Source URL", "Reviewed on"]];
  const now = new Date();
  for (const prospect of prospects) {
    const review = reviewed.get(prospect.id)!;
    rows.push([prospect.name, prospect.title ?? "", prospect.company ?? "", prospect.website ?? "",
      review.contactUrl, review.email ?? "", review.notes, review.evidence, review.sourceUrl, now.toISOString().slice(0, 10)]);
  }
  const reportCsv = "\uFEFF" + rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
  const result = await db.managedResearchOrder.updateMany({
    where: { id, reviewedAt: null },
    data: { campaignId, reviewedAt: now, reportCsv, paymentReference: order.offer === "pilot" ? paymentReference : null },
  });
  return result.count ? NextResponse.json({ ok: true }) : problem("This report was already reviewed.", 409);
}
