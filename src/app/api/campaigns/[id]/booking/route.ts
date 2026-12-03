import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { parseBody, bookingSettingsSchema } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { parseBookingSettings } from "@/lib/booking";

export const runtime = "nodejs";

/* GET — booking settings + all bookings for a campaign */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const bookings = await db.meetingBooking.findMany({
    where: { campaignId: id },
    orderBy: [{ slot: "asc" }],
    include: {
      prospect: { select: { id: true, name: true, title: true, company: true, score: true, tier: true, status: true } },
    },
  });

  return NextResponse.json({ settings: parseBookingSettings(campaign.bookingJson), bookings });
}

/* PUT — save Meeting Link settings */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "booking-settings", max: 30, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id } });
  if (!campaign || campaign.userId !== user.id) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  const parsed = await parseBody(req, bookingSettingsSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const updated = await db.campaign.update({
    where: { id },
    data: { bookingJson: JSON.stringify(parsed.data) },
  });

  await logAudit(user.id, AUDIT.CAMPAIGN_UPDATED, `${campaign.name}: Meeting Link settings saved (${parsed.data.enabled ? "live" : "paused"})`, req);
  return NextResponse.json({ settings: parseBookingSettings(updated.bookingJson) });
}
