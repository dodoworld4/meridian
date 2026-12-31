import { callContext } from "@/lib/seller-knowledge-server";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { campaignUpdateSchema, parseBody } from "@/lib/validation";
import { composeBrief, hasAnyFilter, normalizeFilters, parseFiltersJson } from "@/lib/filters";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { accountForUser } from "@/lib/account";
import { withWebsiteSources } from "@/lib/campaign-intelligence-server";
import { applyConfirmedBuyer, confirmedBuyer } from "@/lib/campaign-intelligence";
import { campaignDescription } from "@/lib/campaign-description";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";

async function getOwnedCampaign(req: NextRequest, id: string) {
  const user = await getSessionUser(req);
  if (!user) return { error: unauthorized() as NextResponse, user: null };
  const membership = await accountForUser(user.id);
  const campaign = await db.campaign.findUnique({ where: { id }, include: { shares: true } });
  if (!campaign || !membership || campaign.accountId !== membership.account.id || (membership.role !== "ADMIN" && !campaign.shares.some((share) => share.userId === user.id))) {
    return { error: NextResponse.json({ error: "Campaign not found." }, { status: 404 }), user: null };
  }
  return { campaign, user, membership };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaign, error } = await getOwnedCampaign(req, id);
  if (error) return error;
  const [guidance,prospects]=await Promise.all([callContext(campaign), db.prospect.findMany({
    where: { campaignId: id },
    orderBy: [{ score: "desc" }, { createdAt: "asc" }],
  })]);
  return NextResponse.json({
    campaign: { ...campaign, ...guidance, filters: parseFiltersJson(campaign.filtersJson) },
    prospects,
  });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaign, user, membership, error } = await getOwnedCampaign(req, id);
  if (error) return error;
  if (membership?.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const limited = guard(req, { name: "campaign-update", max: 40, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, campaignUpdateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const body = parsed.data;

  try {
    const data: Prisma.CampaignUpdateInput = {};
    /* `undefined` vs `""` matters: an absent field means "don't touch", an
       empty string means "clear it". Previously `if (body.name)` silently
       dropped empty renames and name-only patches wiped the ICP analysis. */
    if (body.name !== undefined) data.name = body.name;

    const briefChanged = body.brief !== undefined;
    const filtersChanged = body.filters !== undefined;

    if (briefChanged || filtersChanged) {
      /* Resolve the effective filter set: explicit filters win; otherwise keep
         the ones already stored on the campaign so a notes-only edit never
         loses targeting. */
      const clean = filtersChanged
        ? normalizeFilters(body.filters)
        : parseFiltersJson(campaign.filtersJson) ?? normalizeFilters(null);

      /* Resolve the free-form notes part of the brief: an explicit brief wins;
         otherwise preserve the notes embedded in the stored brief. */
      const notes = briefChanged
        ? (body.brief ?? "")
        : campaign.brief.split(/\nTargeting filters selected in Meridian:/)[0].trim();

      data.brief = hasAnyFilter(clean) ? composeBrief(clean, notes) || notes : notes;
      if (filtersChanged) data.filtersJson = JSON.stringify(clean);
    }
    if (body.status) data.status = body.status;
    /* Re-analysis is only needed when the targeting actually changed — a
       rename must not destroy a good ICP analysis. */
    if (briefChanged || filtersChanged || body.buyerIcp) data.icpJson = null;
    if (body.buyerIcp) {
      const buyer = await withWebsiteSources(body.buyerIcp, campaign.buyerIcp);
      data.buyerIcp = buyer;
      const notes = (body.brief ?? campaign.brief).split(/\nTargeting filters selected in Meridian:/)[0].trim();
      const clean = body.filters ? normalizeFilters(body.filters) : parseFiltersJson(campaign.filtersJson) ?? normalizeFilters(null);
      data.brief = composeBrief(clean, campaignDescription(notes, buyer));
      data.icpJson = JSON.stringify(applyConfirmedBuyer(null, buyer));
    } else if (briefChanged && confirmedBuyer(campaign.buyerIcp)) {
      const clean = body.filters ? normalizeFilters(body.filters) : parseFiltersJson(campaign.filtersJson) ?? normalizeFilters(null);
      data.brief = composeBrief(clean, campaignDescription((body.brief ?? "").split(/\nTargeting filters selected in Meridian:/)[0], campaign.buyerIcp));
    }
    const updated = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${membership.account.id} FOR UPDATE`;
      if (campaign.status === "archived" && body.status && body.status !== "archived") {
        const count = await tx.campaign.count({ where: { accountId: membership.account.id, status: { not: "archived" }, isSample: false } });
        if (membership.plan !== "unlimited" && count >= membership.limits.campaigns) return null;
      }
      return tx.campaign.update({ where: { id: campaign.id }, data });
    });
    if (!updated) return NextResponse.json({ error: "Active campaign limit reached. Archive one or upgrade to continue.", upgrade: true }, { status: 402 });
    await logAudit(user.id, AUDIT.CAMPAIGN_UPDATED, updated.name, req);
    return NextResponse.json({ campaign: updated });
  } catch (err) {
    console.error("campaign patch error", err);
    return NextResponse.json({ error: "Could not update campaign." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { campaign, user, membership, error } = await getOwnedCampaign(req, id);
  if (error) return error;
  if (membership?.role !== "ADMIN") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  await db.campaign.delete({ where: { id: campaign.id } });
  await logAudit(user.id, AUDIT.CAMPAIGN_DELETED, `${campaign.name} (${campaign.id})`, req);
  return NextResponse.json({ ok: true });
}
