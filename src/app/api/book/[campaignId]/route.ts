import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { guard } from "@/lib/rate-limit";
import { parseBody, publicBookingSchema } from "@/lib/validation";
import { computeOpenSlots, parseBookingSettings, slotIsOpen } from "@/lib/booking";
import { logActivity, logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * PUBLIC endpoint — powers the prospect-facing Meeting Link page.
 * GET  → booking page payload (campaign name, SDR name, intro, open slots)
 * POST → create a booking (rate limited, slot re-validated server side)
 */

/* GET /api/book/<campaignId> */
export async function GET(req: NextRequest, { params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id: campaignId },
    include: { user: { select: { name: true, company: true } } },
  });
  if (!campaign) {
    return NextResponse.json({ error: "This meeting link does not exist." }, { status: 404 });
  }

  const settings = parseBookingSettings(campaign.bookingJson);
  if (!settings.enabled) {
    return NextResponse.json({ error: "This meeting link is currently paused." }, { status: 403 });
  }

  const taken = await db.meetingBooking.findMany({
    where: { campaignId, status: { in: ["scheduled", "completed"] } },
    select: { slot: true },
  });

  const openSlots = computeOpenSlots(
    settings,
    taken.map((t) => t.slot.toISOString())
  );

  return NextResponse.json({
    campaign: { id: campaign.id, name: campaign.name },
    host: campaign.user.name || "Your SDR",
    company: campaign.user.company || "",
    intro: settings.intro || "",
    slotMin: settings.slotMin,
    days: openSlots,
  });
}

/* POST /api/book/<campaignId> */
export async function POST(req: NextRequest, { params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  // Anonymous prospects: strict IP rate limit stops slot spamming.
  const limited = guard(req, { name: "public-booking", max: 8, windowMs: 15 * 60 * 1000 });
  if (limited) return limited;

  const campaign = await db.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    return NextResponse.json({ error: "This meeting link does not exist." }, { status: 404 });
  }

  const settings = parseBookingSettings(campaign.bookingJson);
  if (!settings.enabled) {
    return NextResponse.json({ error: "This meeting link is currently paused." }, { status: 403 });
  }

  const parsed = await parseBody(req, publicBookingSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { name, email, slot, notes } = parsed.data;

  const taken = await db.meetingBooking.findMany({
    where: { campaignId, status: { in: ["scheduled", "completed"] } },
    select: { slot: true },
  });
  if (!slotIsOpen(settings, taken.map((t) => t.slot.toISOString()), slot)) {
    return NextResponse.json({ error: "That slot was just taken — please pick another time." }, { status: 409 });
  }

  const slotDate = new Date(slot);
  try {
    // Attach to an existing prospect when the email matches; otherwise create an inbound lead.
    // (SQLite Prisma has no case-insensitive filter — compare lowercased in JS.)
    const result = await db.$transaction(async (tx) => {
      const candidates = await tx.prospect.findMany({
        where: { campaignId, email: { not: null } },
        select: { id: true, email: true },
      });
      const existingId = candidates.find((c) => (c.email || "").toLowerCase() === email.toLowerCase())?.id;

      const prospect = existingId
        ? await tx.prospect.update({ where: { id: existingId }, data: { status: "meeting" } })
        : await tx.prospect.create({
            data: {
              campaignId,
              name,
              email,
              company: campaign.name,
              source: "inbound",
              status: "meeting",
              tier: "warm",
              score: 80,
            },
          });

      /* Re-check availability inside the transaction so two concurrent
         submissions of the same slot cannot both pass the outer check. */
      const takenInside = await tx.meetingBooking.findMany({
        where: { campaignId, status: { in: ["scheduled", "completed"] } },
        select: { slot: true },
      });
      if (!slotIsOpen(settings, takenInside.map((t) => t.slot.toISOString()), slot)) {
        return null;
      }

      return tx.meetingBooking.create({
        data: {
          userId: campaign.userId,
          campaignId,
          prospectId: prospect.id,
          name,
          email,
          slot: slotDate,
          durationMin: settings.slotMin,
          notes: notes || null,
        },
      });
    });

    if (!result) {
      return NextResponse.json({ error: "That slot was just taken — please pick another time." }, { status: 409 });
    }
    const booking = result;

    await logActivity(booking.prospectId || campaign.userId, campaignId, campaign.userId, "booking", `${name} booked a meeting for ${slotDate.toLocaleString()} via your Meeting Link`);
    await logAudit(campaign.userId, "meeting.booked", `${campaign.name}: ${name} (${email}) booked ${slotDate.toISOString()}`, req);

    return NextResponse.json({
      ok: true,
      booking: {
        id: booking.id,
        slot: booking.slot.toISOString(),
        durationMin: booking.durationMin,
      },
      prospect: { id: booking.prospectId || "", name },
    });
  } catch (err) {
    console.error("public booking error", err);
    return NextResponse.json({ error: "Could not confirm the booking. Please try again." }, { status: 500 });
  }
}
