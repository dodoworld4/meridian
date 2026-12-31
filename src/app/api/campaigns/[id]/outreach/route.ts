import { loadSeller } from "@/lib/seller-knowledge-server";
import { sellerPrompt } from "@/lib/seller-knowledge";
import { accountForUser } from "@/lib/account";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { outreachGenerateSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { draftOutreachEmail } from "@/lib/ai";
import type { ResearchBrief } from "@/lib/types";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

const MAX_DRAFTS_PER_BATCH = 12;

function parseBrief(json: string | null): ResearchBrief | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as ResearchBrief;
  } catch {
    return null;
  }
}

/* GET — list every outreach row for a campaign with its prospect */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const outreach = await db.outreach.findMany({
    where: { campaignId: id },
    orderBy: [{ createdAt: "desc" }],
    include: {
      prospect: {
        select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true },
      },
    },
  });

  return NextResponse.json({ outreach });
}

/* POST — generate personalized draft emails (status: pending) from AI briefs */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "outreach-generate", max: 10, windowMs: 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const parsed = await parseBody(req, outreachGenerateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const requestedIds = parsed.data.prospectIds?.filter((x) => typeof x === "string").slice(0, MAX_DRAFTS_PER_BATCH);
    if (parsed.data.reuseBrief && requestedIds?.length !== 1) {
      return NextResponse.json({ error: "Choose one prospect to draft an email." }, { status: 400 });
    }

    /* Researched prospects (any brief) with no non-archived sequence yet */
    const activeByProspect = await db.outreach.groupBy({
      by: ["prospectId"],
      where: { campaignId: id, status: { not: "archived" } },
    });
    const activeProspectIds = new Set(activeByProspect.map((o) => o.prospectId));

    const candidates = await db.prospect.findMany({
      where: {
        campaignId: id,
        briefJson: { not: null },
        status: { in: ["researched", "contacted", "qualified"] },
        ...(requestedIds?.length ? { id: { in: requestedIds } } : {}),
        ...(activeProspectIds.size ? { id: { notIn: Array.from(activeProspectIds) } } : {}),
      },
      orderBy: [{ score: "desc" }],
      take: requestedIds?.length || MAX_DRAFTS_PER_BATCH,
    });

    if (candidates.length === 0) {
      return NextResponse.json(
        { error: "No eligible prospects — every researched lead already has an active sequence. Research more leads first." },
        { status: 409 }
      );
    }

    const created: { id: string; prospectId: string; subject: string }[] = [];

    /* Subjects already in use for this campaign so new drafts never repeat. */
    const existingOutreach = parsed.data.reuseBrief ? [] : await db.outreach.findMany({
      where: { campaignId: id },
      select: { subject: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    });
    const usedSubjects: string[] = existingOutreach.map((o) => o.subject).filter(Boolean);

    /* variantIndex rotates the six email frameworks across the batch so every
       lead in one run gets a structurally different, intent-led email. */
    let batchIndex = usedSubjects.length;

    const member = await accountForUser(user.id);
    if (!member || member.account.id !== campaign.accountId) return NextResponse.json({error:"Campaign unavailable."},{status:404});
    const knowledge = await loadSeller(member.account.id, campaign.id);
    for (const p of candidates) {
      const brief = parseBrief(p.briefJson);
      const suggestion = brief?.emailDraft;
      const subject = typeof suggestion?.subject === "string" ? suggestion.subject.trim().slice(0, 200) : "";
      const body = typeof suggestion?.body === "string" ? suggestion.body.trim().slice(0, 8000) : "";
      const draft = parsed.data.reuseBrief && subject && body
        ? { subject, body, framework: "saved brief" }
        : await draftOutreachEmail({
        firstName: p.name.split(" ")[0] || p.name,
        name: p.name,
        title: p.title,
        company: p.company,
        industry: p.industry,
        location: p.location,
        whyCallNow: brief?.whyCallNow,
        intentHook: brief?.intentHook,
        pitchAngle: brief?.pitchAngle,
        triggerEvents: brief?.triggerEvents,
        accountFacts: brief?.accountFacts,
        urgency: brief?.urgency,
        sellerContext: sellerPrompt(knowledge.profile,campaign.brief),
        variantIndex: batchIndex,
        usedSubjects,
      });
      batchIndex += 1;
      usedSubjects.push(draft.subject);
      const row = await db.outreach.create({
        data: {
          userId: user.id,
          campaignId: id,
          prospectId: p.id,
          subject: draft.subject,
          body: draft.body,
          sequenceStep: 1,
          status: "pending",
        },
      });
      await logActivity(p.id, id, user.id, "outreach", `Intent-based draft generated (${draft.framework} angle) — awaiting approval`);
      created.push({ id: row.id, prospectId: p.id, subject: row.subject });
    }

    await logAudit(user.id, AUDIT.OUTREACH_GENERATED, `${campaign.name}: ${created.length} drafts generated`, req);

    const outreach = await db.outreach.findMany({
      where: { campaignId: id },
      orderBy: [{ createdAt: "desc" }],
      include: {
        prospect: {
          select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true },
        },
      },
    });

    return NextResponse.json({ created: created.length, outreach });
  } catch (err) {
    console.error("outreach generation error", err);
    return NextResponse.json({ error: "Outreach generation failed." }, { status: 500 });
  }
}
