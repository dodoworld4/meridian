import "server-only";
import type { Prisma } from "@prisma/client";
import type { PilotResults } from "@/lib/campaign-intelligence";
import { db } from "@/lib/db";

const DAY = 86_400_000;

export async function readPilotResults(accountId: string, start: Date, assignedTo?: string): Promise<PilotResults> {
  const end = new Date(start.getTime() + 7 * DAY);
  const window = { gte: start, lt: new Date(Math.min(end.getTime(), Date.now())) };
  const prospect: Prisma.ProspectWhereInput = {
    campaign: { accountId },
    ...(assignedTo && { ownerId: assignedTo }),
    createdAt: window,
  };
  const [delivered, events, bookings] = await Promise.all([
    db.prospect.count({ where: prospect }),
    db.activityEvent.findMany({
      where: { prospect, createdAt: window, type: { startsWith: "outcome:" } },
      select: { prospectId: true, type: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    db.meetingBooking.findMany({
      where: { campaign: { accountId }, status: { in: ["scheduled", "completed"] }, createdAt: window,
        ...(assignedTo && { prospect: { ownerId: assignedTo } }),
      },
      select: { prospectId: true, email: true },
    }),
  ]);
  const latest = new Map<string, string>();
  const replies = new Set<string>();
  const meetings = new Set<string>();
  // Manual outcomes are recorded as events so a later status change preserves past replies and meetings.
  // Simulated outreach replies and demo calendar actions are deliberately outside these counts.
  for (const event of events) {
    latest.set(event.prospectId, event.type);
    if (event.type === "outcome:responded" || event.type === "outcome:interested") replies.add(event.prospectId);
    if (event.type === "outcome:meeting_booked") meetings.add(event.prospectId);
  }
  for (const row of bookings) meetings.add(row.prospectId ?? `email:${row.email.trim().toLowerCase()}`);
  return {
    startsAt: start.toISOString(), endsAt: end.toISOString(),
    delivered, qualified: delivered - [...latest.values()].filter((outcome) => outcome === "outcome:not_a_fit").length,
    replies: replies.size, meetings: meetings.size,
  };
}
