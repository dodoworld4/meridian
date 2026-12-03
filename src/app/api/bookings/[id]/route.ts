import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { parseBody, bookingPatchSchema } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logActivity, logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/* GET — a single booking (used by the in-tool meeting room) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const booking = await db.meetingBooking.findUnique({
    where: { id },
    include: { campaign: { select: { id: true, name: true, brief: true } } },
  });
  if (!booking || booking.userId !== user.id) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }
  return NextResponse.json({ booking });
}

/* PATCH — mark a booking completed (meeting happened) or cancelled */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "booking-patch", max: 60, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const booking = await db.meetingBooking.findUnique({ where: { id }, include: { campaign: true } });
  if (!booking || booking.userId !== user.id) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const parsed = await parseBody(req, bookingPatchSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { status } = parsed.data;

  const updated = await db.meetingBooking.update({ where: { id }, data: { status } });

  if (booking.prospectId) {
    if (status === "completed") {
      await db.prospect.update({ where: { id: booking.prospectId }, data: { status: "meeting" } }).catch(() => undefined);
    } else if (status === "cancelled") {
      await db.prospect.update({ where: { id: booking.prospectId }, data: { status: "contacted" } }).catch(() => undefined);
    }
    await logActivity(booking.prospectId, booking.campaignId, user.id, "booking", `Booking with ${booking.name} marked ${status}`);
  }

  await logAudit(user.id, "meeting.booking_status", `${booking.campaign.name}: booking with ${booking.name} → ${status}`, req);
  return NextResponse.json({ booking: { ...updated, slot: updated.slot.toISOString() } });
}
