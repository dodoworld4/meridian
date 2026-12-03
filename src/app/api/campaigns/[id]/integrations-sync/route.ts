import { NextRequest, NextResponse } from "next/server";
import { decryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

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

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  const plan = getPlan(user.plan);
  if (!plan.integrations) {
    return NextResponse.json(
      { error: "Apollo & Lusha integrations are available on Pro and Scale. Upgrade from Settings → Plan & billing." },
      { status: 402 }
    );
  }

  const { provider, count } = (await req.json().catch(() => ({}))) as { provider?: string; count?: number };
  const requested = Math.max(1, Math.min(count || 10, 25));

  if (provider === "apollo") {
    if (!user.apolloKey) {
      return NextResponse.json({ error: "Connect your Apollo API key in Integrations first." }, { status: 400 });
    }
    return apolloSync(decryptSecret(user.apolloKey) || "", campaign, requested, user.id, req);
  }
  if (provider === "lusha") {
    if (!user.lushaKey) {
      return NextResponse.json({ error: "Connect your Lusha API key in Integrations first." }, { status: 400 });
    }
    return lushaSync(decryptSecret(user.lushaKey) || "", campaign, requested, user.id, req);
  }
  return NextResponse.json({ error: "Unknown provider. Use 'apollo' or 'lusha'." }, { status: 400 });
}

interface IcpLike {
  targetTitles?: string[];
  targetRegions?: string[];
  targetIndustries?: string[];
}

async function loadIcp(campaign: { icpJson: string | null }): Promise<IcpLike> {
  if (!campaign.icpJson) return {};
  try {
    return JSON.parse(campaign.icpJson) as IcpLike;
  } catch {
    return {};
  }
}

async function apolloSync(
  apiKey: string,
  campaign: { id: string; name: string; icpJson: string | null; sourceMix: string | null; status: string },
  requested: number,
  userId: string,
  req: NextRequest
) {
  const icp = await loadIcp(campaign);
  const titles = icp.targetTitles?.slice(0, 5) || [];
  try {
    const res = await fetch("https://api.apollo.io/v1/mixed/people/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        "X-Api-Key": apiKey,
      },
      body: JSON.stringify({
        api_key: apiKey,
        page: 1,
        per_page: Math.min(requested, 25),
        person_titles: titles,
        organization_locations: icp.targetRegions?.slice(0, 3) || [],
        reveal_personal_emails: false,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error:
            res.status === 401 || res.status === 403
              ? "Apollo rejected the API key. Check the key in Integrations."
              : `Apollo API error ${res.status}. ${text.slice(0, 140)}`,
        },
        { status: 502 }
      );
    }
    const json = (await res.json()) as {
      people?: Array<{
        name?: string;
        title?: string;
        email?: string;
        organization?: { name?: string; website_url?: string; estimated_num_employees?: number; industry?: string };
        city?: string;
        state?: string;
        linkedin_url?: string;
      }>;
    };
    const people = json.people || [];
    if (people.length === 0) {
      return NextResponse.json({ error: "Apollo returned no people for this ICP. Try broadening titles in the brief." }, { status: 502 });
    }
    const existing = await db.prospect.findMany({ where: { campaignId: campaign.id }, select: { name: true, company: true } });
    const keys = new Set(existing.map((p) => `${p.name}|${p.company}`.toLowerCase().trim()));
    let inserted = 0;
    for (const person of people) {
      const name = person.name?.trim();
      const company = person.organization?.name?.trim();
      if (!name) continue;
      const key = `${name}|${company || ""}`.toLowerCase().trim();
      if (keys.has(key)) continue;
      keys.add(key);
      await db.prospect.create({
        data: {
          campaignId: campaign.id,
          name: name.slice(0, 120),
          title: person.title?.slice(0, 160) || null,
          company: company?.slice(0, 160) || null,
          email: person.email?.slice(0, 160) || null,
          location: [person.city, person.state].filter(Boolean).join(", ").slice(0, 120) || null,
          industry: person.organization?.industry?.slice(0, 120) || null,
          companySize: person.organization?.estimated_num_employees ? String(person.organization.estimated_num_employees) : null,
          website: person.organization?.website_url?.slice(0, 200) || null,
          linkedinUrl: person.linkedin_url?.slice(0, 300) || null,
          source: "apollo",
          status: "new",
        },
      });
      inserted++;
      if (inserted >= requested) break;
    }
    const mix = campaign.sourceMix ? (campaign.sourceMix.includes("apollo") ? campaign.sourceMix : `${campaign.sourceMix}, apollo`) : "apollo";
    await db.campaign.update({ where: { id: campaign.id }, data: { sourceMix: mix, status: "active" } });
    await logAudit(userId, AUDIT.INTEGRATION_SYNC, `apollo -> ${campaign.name}: ${inserted} leads`, req);
    return NextResponse.json({ inserted, provider: "apollo", found: people.length });
  } catch (err) {
    console.error("apollo sync error", err);
    return NextResponse.json(
      { error: "Could not reach the Apollo API from the server. Check the key, plan entitlements and network, or use AI sourcing / CSV import." },
      { status: 502 }
    );
  }
}

async function lushaSync(
  apiKey: string,
  campaign: { id: string; name: string; icpJson: string | null; sourceMix: string | null; status: string },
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
    const existing = await db.prospect.findMany({ where: { campaignId: campaign.id }, select: { name: true, company: true } });
    const keys = new Set(existing.map((p) => `${p.name}|${p.company}`.toLowerCase().trim()));
    let inserted = 0;
    for (const person of people) {
      const name = person.fullName?.trim();
      const company = person.company?.name?.trim();
      if (!name) continue;
      const key = `${name}|${company || ""}`.toLowerCase().trim();
      if (keys.has(key)) continue;
      keys.add(key);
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
    return NextResponse.json({ inserted, provider: "lusha", found: people.length });
  } catch (err) {
    console.error("lusha sync error", err);
    return NextResponse.json(
      { error: "Could not reach the Lusha API from the server. Check the key and network, or use AI sourcing / CSV import." },
      { status: 502 }
    );
  }
}
