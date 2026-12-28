import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { OUT_OF_QUEUE_OUTCOMES } from "@/lib/campaign-intelligence";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const RESEARCHED_STATUSES = ["researched", "contacted", "qualified", "meeting"];
const CONTACTED_STATUSES = ["contacted", "qualified", "meeting"];

/** Normalised grouping key: website domain when present, else the company name. */
function domainOf(website: string | null | undefined, company: string | null | undefined): string {
  if (website) {
    try {
      const url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
      if (url.hostname && url.hostname.includes(".")) return url.hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      /* fall through to the company name */
    }
  }
  return (company || "").trim().toLowerCase() || "unknown";
}

function cleanSiteParam(value: string): string {
  const raw = value.trim().toLowerCase();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return raw.replace(/^www\./, "");
  }
}

/** Shared campaign scope: admins see the whole account, members only their leads and shares. */
function campaignScope(member: NonNullable<Awaited<ReturnType<typeof accountForUser>>>, userId: string) {
  return {
    accountId: member.account.id,
    status: { not: "archived" },
    ...(member.role !== "ADMIN" && {
      OR: [{ shares: { some: { userId } } }, { prospects: { some: { ownerId: userId } } }],
    }),
  };
}

const prospectSelect = {
  id: true, name: true, title: true, company: true, email: true, phone: true,
  website: true, linkedinUrl: true, score: true, tier: true, status: true,
  outcome: true, briefPending: true, recentSignal: true, followUpAt: true,
  campaignId: true, campaign: { select: { name: true } },
} as const;

type ProspectRow = {
  id: string; name: string; title: string | null; company: string | null;
  email: string | null; phone: string | null; website: string | null; linkedinUrl: string | null;
  score: number; tier: string; status: string; outcome: string | null;
  briefPending: boolean; recentSignal: unknown; followUpAt: Date | null;
  campaignId: string; campaign: { name: string };
};

/**
 * Accounts view: companies across the workspace, grouped by website domain.
 * GET            → company list with pipeline counts
 * GET ?website=  → one company plus its matched people (suppression-checked)
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const member = await accountForUser(user.id);
  if (!member) return NextResponse.json({ error: "Account unavailable." }, { status: 403 });

  const site = cleanSiteParam(req.nextUrl.searchParams.get("website") || "");

  const [prospects, suppressions] = await Promise.all([
    db.prospect.findMany({
      where: { campaign: campaignScope(member, user.id) },
      select: prospectSelect,
      orderBy: [{ score: "desc" }, { createdAt: "asc" }],
    }),
    db.suppressionList.findMany({ where: { accountId: member.account.id }, select: { kind: true, value: true } }),
  ]);

  /* Suppressed identifiers: the same person must not surface as callable
     even when they appear under a second campaign or spelling. */
  const suppressedEmails = new Set(suppressions.filter((s) => s.kind === "do_not_contact" && s.value.includes("@")).map((s) => s.value.toLowerCase()));
  const suppressedPhones = new Set(suppressions.filter((s) => s.kind === "do_not_contact" && /^\+?[\d\s().-]{6,}$/.test(s.value)).map((s) => s.value.replace(/\D/g, "")));
  const suppressedLinks = new Set(suppressions.filter((s) => s.kind === "do_not_contact" && /linkedin\.com/i.test(s.value)).map((s) => s.value.toLowerCase().replace(/[/?#]+$/, "")));
  const suppressedDomains = new Set(suppressions.filter((s) => s.kind === "do_not_contact" && !s.value.includes("@") && !/linkedin\.com/i.test(s.value)).map((s) => s.value.toLowerCase().replace(/^www\./, "")));

  const isSuppressed = (p: ProspectRow): boolean => {
    if (p.email && suppressedEmails.has(p.email.toLowerCase())) return true;
    if (p.phone && suppressedPhones.has(p.phone.replace(/\D/g, ""))) return true;
    if (p.linkedinUrl && suppressedLinks.has(p.linkedinUrl.toLowerCase().replace(/[/?#]+$/, ""))) return true;
    if (p.website) {
      const domain = domainOf(p.website, p.company);
      if (domain !== "unknown" && suppressedDomains.has(domain)) return true;
    }
    return false;
  };

  const decorate = (p: ProspectRow) => ({
    id: p.id,
    name: p.name,
    title: p.title,
    company: p.company,
    email: p.email,
    phone: p.phone,
    website: p.website,
    linkedinUrl: p.linkedinUrl,
    score: p.score,
    tier: p.tier,
    status: p.status,
    outcome: p.outcome,
    briefPending: p.briefPending,
    recentSignal: p.recentSignal,
    followUpAt: p.followUpAt ? p.followUpAt.toISOString() : null,
    campaignId: p.campaignId,
    campaignName: p.campaign.name,
    suppressed: isSuppressed(p),
  });

  if (site) {
    const matched = prospects.filter((p) => domainOf(p.website, p.company) === site);
    if (matched.length === 0) {
      return NextResponse.json({ company: null, prospects: [] });
    }
    const head = matched[0];
    return NextResponse.json({
      company: {
        key: site,
        name: head.company || head.campaign.name,
        domain: site,
        website: head.website,
        people: matched.length,
        researched: matched.filter((p) => RESEARCHED_STATUSES.includes(p.status)).length,
        contacted: matched.filter((p) => CONTACTED_STATUSES.includes(p.status)).length,
        meetings: matched.filter((p) => p.status === "meeting" || p.outcome === "meeting_booked").length,
        avgScore: matched.length ? Math.round(matched.reduce((sum, p) => sum + p.score, 0) / matched.length) : 0,
      },
      prospects: matched.slice(0, 200).map(decorate),
    });
  }

  /* Group by domain across all visible campaigns. */
  const groups = new Map<string, ProspectRow[]>();
  for (const p of prospects) {
    const key = domainOf(p.website, p.company);
    const bucket = groups.get(key);
    if (bucket) bucket.push(p);
    else groups.set(key, [p]);
  }

  const companies = Array.from(groups.entries()).map(([key, rows]) => ({
    key,
    name: rows[0]?.company || key,
    domain: key,
    website: rows[0]?.website || null,
    people: rows.length,
    researched: rows.filter((p) => RESEARCHED_STATUSES.includes(p.status)).length,
    contacted: rows.filter((p) => CONTACTED_STATUSES.includes(p.status)).length,
    meetings: rows.filter((p) => p.status === "meeting" || p.outcome === "meeting_booked").length,
    hot: rows.filter((p) => p.tier === "hot" && (p.outcome === null || !OUT_OF_QUEUE_OUTCOMES.includes(p.outcome as (typeof OUT_OF_QUEUE_OUTCOMES)[number]))).length,
    avgScore: rows.length ? Math.round(rows.reduce((sum, p) => sum + p.score, 0) / rows.length) : 0,
  }));

  companies.sort((a, b) => b.people - a.people || b.avgScore - a.avgScore);

  return NextResponse.json({
    companies,
    total: companies.length,
    suppressedCount: prospects.filter(isSuppressed).length,
  });
}
