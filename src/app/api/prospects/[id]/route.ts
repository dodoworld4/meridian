import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { prospectUpdateSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, logActivity, AUDIT } from "@/lib/audit";
import { accountForUser } from "@/lib/account";
import { outcomeLabels, confirmedBuyer } from "@/lib/campaign-intelligence";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  researching: "Researching",
  researched: "Researched",
  contacted: "Contacted",
  qualified: "Qualified",
  archived: "Archived",
  meeting: "Meeting booked",
};

async function getOwnedProspect(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() as NextResponse, user: null };
  const membership = await accountForUser(user.id);
  const prospect = await db.prospect.findUnique({ where: { id }, include: { campaign: { include: { shares: true } } } });
  if (!prospect || !membership || prospect.campaign.accountId !== membership.account.id ||
    (membership.role !== "ADMIN" && prospect.ownerId !== user.id && !prospect.campaign.shares.some((share) => share.userId === user.id))) {
    return { error: NextResponse.json({ error: "Prospect not found." }, { status: 404 }), user: null };
  }
  return { prospect, user, membership };
}

/** Prospect detail + pipeline timeline (activity events). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { prospect, user, membership, error } = await getOwnedProspect(req, id);
  if (error) return error;

  const activity = await db.activityEvent.findMany({
    where: { prospectId: prospect.id, type: { not: "apollo-phone-request" } },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { id: true, type: true, message: true, createdAt: true },
  });

  /* Likely pain points come from the campaign's confirmed ICP — hypotheses to
     confirm on the call, never presented as observed company facts. */
  let painPoints: string[] = [];
  try {
    const icp = prospect.campaign.icpJson ? confirmedBuyer(JSON.parse(prospect.campaign.icpJson)) : null;
    painPoints = (icp?.painPoints ?? []).slice(0, 4);
  } catch {
    painPoints = [];
  }
  return NextResponse.json({ prospect, activity, canEdit: membership.role === "ADMIN" || prospect.ownerId === user.id, painPoints });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { prospect, user, membership, error } = await getOwnedProspect(req, id);
  if (error) return error;
  if (membership?.role !== "ADMIN" && prospect.ownerId !== user.id) return NextResponse.json({ error: "This lead is view only." }, { status: 403 });

  const limited = guard(req, { name: "prospect-update", max: 60, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, prospectUpdateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const body = parsed.data;
  if (membership?.role !== "ADMIN" && (body.email !== undefined || body.phone !== undefined || body.watched !== undefined)) {
    return NextResponse.json({ error: "Members can update only status and notes." }, { status: 403 });
  }

  try {
    const data: Prisma.ProspectUpdateInput = {};
    if (body.status) {
      data.status = body.status;
      if (body.status === "contacted") data.contactedAt = new Date();
    }
    if (body.email !== undefined) data.email = body.email || null;
    if (body.phone !== undefined) data.phone = body.phone || null;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.followUpAt !== undefined) data.followUpAt = body.followUpAt ? new Date(body.followUpAt) : null;
    if (body.callResult !== undefined) data.lastCallResult = body.callResult || null;
    if (body.callResult === "connected" && !["qualified", "archived"].includes(prospect.status)) { data.status = "contacted"; data.contactedAt = new Date(); }
    if (body.watched !== undefined) data.watchedAt = body.watched ? new Date() : null;
    if (body.outcome !== undefined) {
      if (prospect.status === "researching") return NextResponse.json({ error: "Wait for research to finish before changing the outcome." }, { status: 409 });
      data.outcome = body.outcome;
      data.outcomeReason = body.outcome === "not_a_fit" ? body.outcomeReason ?? null : null;
    }
    const updated = await db.$transaction(async (tx) => {
      const row = await tx.prospect.update({
        where: { id: prospect.id, ...(body.outcome !== undefined && { status: { not: "researching" } }) },
        data,
      });
      if (body.callResult || body.callNote) await tx.activityEvent.create({ data: { prospectId: row.id, campaignId: row.campaignId, userId: user.id, type: "call", message: [body.callResult?.replaceAll("_", " "), body.callNote, body.followUpAt && "Follow-up: " + body.followUpAt].filter(Boolean).join(" · ") } });
      if (body.outcome !== undefined && (body.outcome !== prospect.outcome || body.outcomeReason !== undefined)) {
        const label = body.outcome ? outcomeLabels[body.outcome] : "Outcome cleared";
        await tx.activityEvent.create({ data: {
          prospectId: row.id, campaignId: row.campaignId, userId: user.id,
          type: `outcome:${body.outcome ?? "cleared"}`,
          message: body.outcomeReason ? `${label} · ${body.outcomeReason}` : label,
        } });
      }
      return row;
    });

    if (body.status && body.status !== prospect.status) {
      await logActivity(prospect.id, prospect.campaignId, user.id, "status", `Status changed ${STATUS_LABELS[prospect.status] || prospect.status} → ${STATUS_LABELS[body.status] || body.status}`);
      await logAudit(user.id, AUDIT.PROSPECT_STATUS, `${prospect.name}: ${prospect.status} -> ${body.status}`, req);
    }
    return NextResponse.json({ prospect: updated });
  } catch (err) {
    console.error("prospect patch error", err);
    return NextResponse.json({ error: "Could not update prospect." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { prospect, user, membership, error } = await getOwnedProspect(req, id);
  if (error) return error;
  if (membership?.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  await db.prospect.delete({ where: { id: prospect.id } });
  await logAudit(user.id, AUDIT.PROSPECT_DELETED, `${prospect.name} (${prospect.company || "unknown"})`, req);
  return NextResponse.json({ ok: true });
}
