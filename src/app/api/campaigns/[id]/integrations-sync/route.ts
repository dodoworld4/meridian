import type { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { parseFiltersJson, type CampaignFilters } from "@/lib/filters";
import { decryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { findTeamDuplicates, loadTeamLeadIndex, type DuplicateHit, type TeamLeadIndex } from "@/lib/team-pool";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

/**
 * Bring-your-own-key sync with Apollo.io or Lusha.
 * Attempts a real search against the provider API using the user's saved key.
 * Falls back with a clear, actionable error if the provider rejects or is unreachable.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // Provider calls are metered on the customer's own key — 20 syncs / 10 min.
  const limited = guard(req, { name: "integration-sync", max: 20, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.accountId !== membership.account.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if (!membership.active || membership.plan === "trial") {
    return NextResponse.json(
      { error: "Apollo & Lusha integrations require an active paid plan. Upgrade from Settings → Plan & billing." },
      { status: 402 }
    );
  }

  const { provider, count, activeHiring } = (await req.json().catch(() => ({}))) as { provider?: string; count?: number; activeHiring?: boolean };
  const requested = typeof count === "number" && Number.isFinite(count) ? Math.max(1, Math.min(Math.trunc(count), 25)) : 10;

  if (provider === "apollo") {
    if (!user.apolloKey) {
      return NextResponse.json({ error: "Connect your Apollo API key in Integrations first." }, { status: 400 });
    }
    return apolloSync(decryptSecret(user.apolloKey) || "", campaign, membership.account.id, requested, activeHiring === true, user.id, req);
  }
  if (provider === "lusha") {
    if (!user.lushaKey) {
      return NextResponse.json({ error: "Connect your Lusha API key in Integrations first." }, { status: 400 });
    }
    return lushaSync(decryptSecret(user.lushaKey) || "", campaign, membership.account.id, requested, user.id, req);
  }
  return NextResponse.json({ error: "Unknown provider. Use 'apollo' or 'lusha'." }, { status: 400 });
}

interface IcpLike {
  targetTitles?: string[];
  targetRegions?: string[];
  targetIndustries?: string[];
  companySize?: string;
}

async function loadIcp(campaign: { icpJson: string | null }): Promise<IcpLike> {
  if (!campaign.icpJson) return {};
  try {
    return JSON.parse(campaign.icpJson) as IcpLike;
  } catch {
    return {};
  }
}

const apolloSeniority: Record<string, string> = {
  "C-Suite (CEO, CTO, CFO, COO, CRO)": "c_suite",
  "Founder / Co-Founder": "founder",
  "President / Owner": "owner",
  "EVP / SVP": "vp",
  "VP / Vice President": "vp",
  Director: "director",
  "Head of Department": "head",
  Manager: "manager",
  "Team Lead": "senior",
};

type ApolloPerson = {
  id?: string;
  name?: string;
  title?: string;
  email?: string;
  match_confidence?: string;
  city?: string;
  state?: string;
  country?: string;
  linkedin_url?: string;
  organization?: { name?: string; industry?: string; website_url?: string; estimated_num_employees?: number };
};

function cleanValues(values: unknown, count: number): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.flatMap((value) => typeof value === "string" && value.trim() ? [value.trim().slice(0, 120)] : []))].slice(0, count);
}

const apolloIndustries: Record<string, string> = {
  "healthcare": "hospital & health care",
  "hospital & health care": "hospital & health care",
  "it services & msp": "information technology & services",
  "information technology & services": "information technology & services",
};

function apolloSearchParams(icp: IcpLike, filters: CampaignFilters | null, activeHiring: boolean) {
  const params = new URLSearchParams();
  const titles = cleanValues(icp.targetTitles, 12);
  const seniorities = cleanValues(filters?.seniorities, 10).flatMap((value) => apolloSeniority[value] || []);
  const regions = cleanValues(filters?.geographies.length ? filters.geographies : icp.targetRegions, 12).flatMap((value) => {
    if (value === "Global / Remote") return [];
    if (value === "DACH (Germany, Austria, Switzerland)") return ["Germany", "Austria", "Switzerland"];
    if (value === "Australia & New Zealand") return ["Australia", "New Zealand"];
    // Apollo accepts cities, states and countries, not Meridian's broad regions.
    return /^(North America|Europe|Nordics|Benelux|Southern Europe|Eastern Europe|Middle East|Africa|APAC|Southeast Asia|LATAM|global|remote)$/i.test(value) ? [] : [value];
  });
  for (const title of titles) params.append("person_titles[]", title);
  if (titles.length) params.set("include_similar_titles", "false");
  for (const seniority of new Set(seniorities)) params.append("person_seniorities[]", seniority);
  for (const region of new Set(regions)) params.append("person_locations[]", region);
  const industries = cleanValues(filters?.industries.length ? filters.industries : icp.targetIndustries, 12);
  const apolloIndustryNames = industries.flatMap(value => apolloIndustries[value.toLowerCase()] || []);
  for (const industry of new Set(apolloIndustryNames)) params.append("organization_industries[]", industry);
  const size = typeof icp.companySize === "string"
    ? icp.companySize.trim().match(/^(\d[\d,]*)\s*[-–]\s*(\d[\d,]*)(?:\s+employees)?$/i)
    : null;
  if (size) {
    const min = Number(size[1].replaceAll(",", ""));
    const max = Number(size[2].replaceAll(",", ""));
    if (Number.isSafeInteger(min) && Number.isSafeInteger(max) && min > 0 && max >= min) {
      params.append("organization_num_employees_ranges[]", `${min},${max}`);
    }
  }
  if (activeHiring) {
    params.set("organization_num_jobs_range[min]", "1");
    params.set("organization_job_posted_at_range[min]", new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10));
  }
  return { params, titles, seniorities, regions };
}

function apolloError(status: number, step: "search" | "enrichment") {
  if (status === 401) return "Apollo rejected the API key. Reconnect a valid key in Integrations.";
  if (status === 403 || status === 404) {
    const endpoint = step === "search" ? "mixed_people/api_search" : "people/bulk_match";
    return `Apollo denied ${step} (HTTP ${status}). Check access to ${endpoint} in Apollo. Free accounts need an eligible work email for search and enrichment.`;
  }
  if (status === 402) return "Apollo reports insufficient enrichment credits. Check your credits in Apollo.";
  if (status === 429) return "Apollo is rate limiting this search. Try again shortly.";
  return `Apollo ${step} returned HTTP ${status}. Check your Apollo plan and credits.`;
}

async function apolloSync(
  apiKey: string,
  campaign: { id: string; name: string; icpJson: string | null; filtersJson: string | null; sourceMix: string | null },
  accountId: string,
  requested: number,
  activeHiring: boolean,
  userId: string,
  req: NextRequest
) {
  const icp = await loadIcp(campaign);
  const filters = parseFiltersJson(campaign.filtersJson);
  const { params, titles, seniorities, regions } = apolloSearchParams(icp, filters, activeHiring);

  if (!titles.length && !seniorities.length) {
    return NextResponse.json({ error: "Analyze your buyer brief or select a seniority before searching Apollo." }, { status: 400 });
  }
  const headers = { "Content-Type": "application/json", "X-Api-Key": apiKey };
  const deadline = AbortSignal.timeout(40_000);
  try {
    /* Duplicate protection is team-wide — Apollo person IDs and contact
       identity are matched against every campaign in the account. */
    const [teamIndex, accountLeads] = await Promise.all([
      loadTeamLeadIndex(accountId),
      db.prospect.findMany({
        where: { campaign: { accountId } },
        select: { notes: true },
      }),
    ]);
    const seenIds = new Set(accountLeads.flatMap((person) => {
      const id = person.notes?.match(/^Apollo person ID: (\S+)/m)?.[1];
      return id ? [id] : [];
    }));
    const seen = { emails: new Set<string>(), linkedins: new Set<string>(), nameKeys: new Set<string>() };
    const teamSkipped: DuplicateHit[] = [];
    const candidates: string[] = [];
    const limit = Math.min(100, Math.max(25, requested * 3));
    for (let page = 1; page <= 3 && candidates.length < requested * 3; page++) {
      params.set("page", String(page));
      params.set("per_page", String(limit));
      const response = await fetch(`https://api.apollo.io/api/v1/mixed_people/api_search?${params}`, { method: "POST", headers, signal: deadline });
      if (!response.ok) return NextResponse.json({ error: apolloError(response.status, "search") }, { status: 502 });
      const { people = [] } = await response.json() as { people?: ApolloPerson[] };
      for (const person of people) {
        if (!person.id || seenIds.has(person.id)) continue;
        seenIds.add(person.id);
        candidates.push(person.id);
        if (candidates.length >= requested * 3) break;
      }
      if (people.length < limit) break;
    }

    const prospects: Prisma.ProspectCreateManyInput[] = [];
    const industries = cleanValues(filters?.industries.length ? filters.industries : icp.targetIndustries, 12);
    let warning: string | undefined;
    for (let offset = 0; offset < candidates.length && prospects.length < requested;) {
      const ids = candidates.slice(offset, offset + Math.min(10, requested - prospects.length));
      offset += ids.length;
      const response = await fetch("https://api.apollo.io/api/v1/people/bulk_match?reveal_personal_emails=false&reveal_phone_number=false", {
        method: "POST", headers, signal: deadline, body: JSON.stringify({ details: ids.map((id) => ({ id })) }),
      }).catch(() => null);
      if (!response?.ok) {
        warning = response ? apolloError(response.status, "enrichment") : "Apollo enrichment timed out.";
        break;
      }
      const { matches = [] } = await response.json() as { matches?: Array<ApolloPerson | null> };
      for (const person of matches) {
        if (prospects.length >= requested) break;
        if (!person?.id || !ids.includes(person.id) || !person.name?.trim() || !person.title?.trim() ||
            !person.organization?.name?.trim() || person.match_confidence === "low" || person.match_confidence === "none") continue;
        const dupHits = findTeamDuplicates(teamIndex, [{ name: person.name.trim(), company: person.organization.name.trim(), email: person.email ?? null, linkedinUrl: person.linkedin_url ?? null }], seen);
        if (dupHits.length) { teamSkipped.push(...dupHits); continue; }
        const industry = person.organization.industry?.trim();
        const industryMatch = industry && industries.some((value) => (apolloIndustries[value.toLowerCase()] || value.toLowerCase()) === industry.toLowerCase());
        const reason = [
          `Apollo lists ${person.title.trim()} at ${person.organization.name.trim()}.`,
          regions.length ? "Matched the selected location filter in Apollo." : "",
          seniorities.length ? "Matched the selected seniority filter in Apollo." : "",
          industryMatch ? `Industry match: ${industry}.` : industries.length ? "Industry fit is unconfirmed." : "",
          activeHiring ? "Apollo returned this employer under the active hiring and 30-day posting filters." : "",
        ].filter(Boolean).join(" ");
        prospects.push({
          campaignId: campaign.id,
          name: person.name.trim().slice(0, 120),
          title: person.title.trim().slice(0, 160),
          company: person.organization.name.trim().slice(0, 160),
          email: person.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email) && person.email.toLowerCase() !== "email_not_unlocked@domain.com" ? person.email.slice(0, 160) : null,
          location: [person.city, person.state, person.country].filter(Boolean).join(", ").slice(0, 120) || null,
          industry: industry?.slice(0, 120) || null,
          companySize: person.organization.estimated_num_employees ? String(person.organization.estimated_num_employees) : null,
          website: person.organization.website_url?.slice(0, 200) || null,
          linkedinUrl: person.linkedin_url?.slice(0, 300) || null,
          notes: `Apollo match: ${reason.slice(0, 650)}\nApollo person ID: ${person.id}`,
          source: "apollo",
          status: "new",
        });
      }
    }
    if (warning && !prospects.length) return NextResponse.json({ error: warning }, { status: 502 });
    if (!prospects.length) {
      if (teamSkipped.length) return NextResponse.json({ inserted: 0, provider: "apollo", found: candidates.length, teamSkippedCount: teamSkipped.length, teamSkipped: teamSkipped.slice(0, 5) });
      return NextResponse.json({ inserted: 0, provider: "apollo", found: candidates.length });
    }
    const mix = campaign.sourceMix ? (campaign.sourceMix.includes("apollo") ? campaign.sourceMix : `${campaign.sourceMix}, apollo`) : "apollo";
    const [saved] = await db.$transaction([
      db.prospect.createMany({ data: prospects }),
      db.campaign.update({ where: { id: campaign.id }, data: { sourceMix: mix, status: "active" } }),
    ]);
    await logAudit(userId, AUDIT.INTEGRATION_SYNC, `apollo -> ${campaign.name}: ${saved.count} leads`, req);
    return NextResponse.json({ inserted: saved.count, provider: "apollo", found: candidates.length, warning, teamSkippedCount: teamSkipped.length, teamSkipped: teamSkipped.slice(0, 5) });
  } catch {
    return NextResponse.json({ error: "Apollo search did not complete. Check your Apollo connection and try again." }, { status: 502 });
  }
}

async function lushaSync(
  apiKey: string,
  campaign: { id: string; name: string; icpJson: string | null; sourceMix: string | null; status: string },
  accountId: string,
  requested: number,
  userId: string,
  req: NextRequest
) {
  // Lusha's company/person search API. Kept best-effort like Apollo.
  const icp = await loadIcp(campaign);
  try {
    const res = await fetch("https://api.lusha.com/person", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        api_key: apiKey,
      },
      body: JSON.stringify({
        pages: { page: 1, pageSize: Math.min(requested, 25) },
        filters: { titles: icp.targetTitles?.slice(0, 5) || [] },
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error:
            res.status === 401 || res.status === 403
              ? "Lusha rejected the API key. Check the key in Integrations."
              : `Lusha API error ${res.status}. ${text.slice(0, 140)}`,
        },
        { status: 502 }
      );
    }
    const json = (await res.json()) as {
      data?: Array<{
        fullName?: string;
        jobTitle?: string;
        email?: string;
        company?: { name?: string; website?: string; industry?: string; size?: string };
        city?: string;
        country?: string;
      }>;
    };
    const people = json.data || [];
    if (people.length === 0) {
      return NextResponse.json({ error: "Lusha returned no people for this ICP. Try broadening titles in the brief." }, { status: 502 });
    }
    const teamIndex: TeamLeadIndex = await loadTeamLeadIndex(accountId);
    const seen = { emails: new Set<string>(), linkedins: new Set<string>(), nameKeys: new Set<string>() };
    const teamSkipped: DuplicateHit[] = [];
    let inserted = 0;
    for (const person of people) {
      const name = person.fullName?.trim();
      const company = person.company?.name?.trim();
      if (!name) continue;
      const dupHits = findTeamDuplicates(teamIndex, [{ name, company, email: person.email ?? null, linkedinUrl: null }], seen);
      if (dupHits.length) { teamSkipped.push(...dupHits); continue; }
      await db.prospect.create({
        data: {
          campaignId: campaign.id,
          name: name.slice(0, 120),
          title: person.jobTitle?.slice(0, 160) || null,
          company: company?.slice(0, 160) || null,
          email: person.email?.slice(0, 160) || null,
          location: [person.city, person.country].filter(Boolean).join(", ").slice(0, 120) || null,
          industry: person.company?.industry?.slice(0, 120) || null,
          companySize: person.company?.size?.slice(0, 60) || null,
          website: person.company?.website?.slice(0, 200) || null,
          source: "lusha",
          status: "new",
        },
      });
      inserted++;
      if (inserted >= requested) break;
    }
    const mix = campaign.sourceMix ? (campaign.sourceMix.includes("lusha") ? campaign.sourceMix : `${campaign.sourceMix}, lusha`) : "lusha";
    await db.campaign.update({ where: { id: campaign.id }, data: { sourceMix: mix, status: "active" } });
    await logAudit(userId, AUDIT.INTEGRATION_SYNC, `lusha -> ${campaign.name}: ${inserted} leads`, req);
    return NextResponse.json({ inserted, provider: "lusha", found: people.length, teamSkippedCount: teamSkipped.length, teamSkipped: teamSkipped.slice(0, 5) });
  } catch (err) {
    console.error("lusha sync error", err);
    return NextResponse.json(
      { error: "Could not reach the Lusha API from the server. Check the key and network, or use AI sourcing / CSV import." },
      { status: 502 }
    );
  }
}
