import { db } from "@/lib/db";

/* ------------------------------------------------------------------ */
/* Manager dashboard metrics                                           */
/*                                                                     */
/* Every number is computed from real logged data:                     */
/* - assigned: leads currently owned by the rep in scope               */
/* - worked:   distinct leads with at least one activity by the rep    */
/* - calls / emails: ActivityEvent rows of that type in the window     */
/* - replies:  Outreach rows that reached "replied"/"meeting"          */
/* - meetings: distinct leads with an Outreach "meeting", a MeetingNote */
/*             or the "meeting" disposition in the window              */
/* - notFit:   leads marked Not a fit (archived) in the window         */
/* ------------------------------------------------------------------ */

export type DashboardRange = "today" | "7d" | "30d" | "custom";

export interface DashboardWindow {
  label: string;
  from: Date;
  to: Date;
}

export function resolveWindow(range: DashboardRange, fromRaw?: string | null, toRaw?: string | null): DashboardWindow {
  const now = new Date();
  const end = new Date(now.getTime() + 60_000); // small margin so "today" includes this minute
  if (range === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { label: "Today", from: start, to: end };
  }
  if (range === "custom" && fromRaw) {
    const from = new Date(`${fromRaw}T00:00:00`);
    const to = toRaw ? new Date(`${toRaw}T23:59:59`) : end;
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && from <= to) {
      return { label: `${fromRaw} → ${toRaw || fromRaw}`, from, to };
    }
  }
  const days = range === "30d" ? 30 : 7;
  return { label: `Last ${days} days`, from: new Date(now.getTime() - days * 86_400_000), to: end };
}

export interface RepMetrics {
  id: string;
  name: string;
  email: string;
  role: string;
  assigned: number;
  worked: number;
  calls: number;
  emails: number;
  replies: number;
  meetings: number;
  notFit: number;
  leadToCall: number | null;
  callToReply: number | null;
  replyToMeeting: number | null;
}

const pct = (num: number, den: number): number | null => (den > 0 ? Math.round((num / den) * 100) : null);

function finalize(row: Omit<RepMetrics, "leadToCall" | "callToReply" | "replyToMeeting">): RepMetrics {
  return { ...row, leadToCall: pct(row.calls, row.assigned), callToReply: pct(row.replies, row.calls), replyToMeeting: pct(row.meetings, row.replies) };
}

function emptyRow(member: { id: string; name: string | null; email: string; accountRole: string }): RepMetrics {
  return finalize({ id: member.id, name: member.name || member.email, email: member.email, role: member.accountRole, assigned: 0, worked: 0, calls: 0, emails: 0, replies: 0, meetings: 0, notFit: 0 });
}

export interface DashboardData {
  window: DashboardWindow;
  team: RepMetrics & { unassigned: number };
  reps: RepMetrics[];
  timeseries: { date: string; calls: number; emails: number }[];
  outcomes: { status: string; label: string; count: number }[];
  campaignsPerformance: { campaignId: string; name: string; leads: number; assigned: number; calls: number; replies: number; meetings: number; notFit: number }[];
  unassigned: number;
}

export interface DashboardFilters {
  accountId: string;
  campaignId?: string | null;
  repId?: string | null;
  window: DashboardWindow;
}

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  researching: "Researching",
  researched: "Researched",
  contacted: "Contacted",
  qualified: "Qualified",
  meeting: "Meeting booked",
  archived: "Not a fit",
};

export async function computeDashboard(filters: DashboardFilters): Promise<DashboardData & { members: { id: string; name: string | null; email: string; accountRole: string }[]; campaigns: { id: string; name: string }[] }> {
  const { accountId, campaignId, repId, window } = filters;
  const campaignScope = { accountId, ...(campaignId ? { id: campaignId } : {}) };

  const [members, campaigns] = await Promise.all([
    db.user.findMany({
      where: { accountId },
      select: { id: true, name: true, email: true, accountRole: true },
      orderBy: { createdAt: "asc" },
    }),
    db.campaign.findMany({ where: campaignScope, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const campaignIds = campaigns.map((c) => c.id);
  const shown = repId ? members.filter((m) => m.id === repId) : members;
  const shownIds = new Set(shown.map((m) => m.id));

  const [prospects, activities, outreach, notes] = await Promise.all([
    db.prospect.findMany({
      where: { campaignId: { in: campaignIds } },
      select: { id: true, ownerId: true, campaignId: true, status: true, updatedAt: true },
    }),
    db.activityEvent.findMany({
      where: { campaignId: { in: campaignIds }, createdAt: { gte: window.from, lte: window.to } },
      select: { prospectId: true, userId: true, type: true, createdAt: true, campaignId: true },
    }),
    db.outreach.findMany({
      where: { campaignId: { in: campaignIds }, updatedAt: { gte: window.from, lte: window.to }, status: { in: ["replied", "meeting"] } },
      select: { prospectId: true, userId: true, status: true, campaignId: true },
    }),
    db.meetingNote.findMany({
      where: { campaignId: { in: campaignIds }, createdAt: { gte: window.from, lte: window.to } },
      select: { prospectId: true, userId: true, campaignId: true },
    }),
  ]);

  const campaignSet = new Set(campaignIds);
  const rows = new Map<string, RepMetrics>();
  for (const member of shown) rows.set(member.id, emptyRow(member));

  const prospectsById = new Map(prospects.map((p) => [p.id, p]));
  const meetingsByRep = new Map<string, Set<string>>();
  const addMeeting = (userId: string, prospectId: string) => {
    if (!shownIds.has(userId) || !campaignSet.has(prospectsById.get(prospectId)?.campaignId || "")) return;
    const set = meetingsByRep.get(userId) || new Set<string>();
    set.add(prospectId);
    meetingsByRep.set(userId, set);
  };

  for (const p of prospects) {
    if (p.ownerId && rows.has(p.ownerId)) rows.get(p.ownerId)!.assigned++;
  }
  const workedByRep = new Map<string, Set<string>>();
  const dayKey = (d: Date) => d.toISOString().slice(0, 10);
  const series = new Map<string, { calls: number; emails: number }>();
  for (const event of activities) {
    if (!rows.has(event.userId)) continue;
    if (event.type === "call" || event.type === "email") {
      const row = rows.get(event.userId)!;
      if (event.type === "call") row.calls++;
      else row.emails++;
      const key = dayKey(event.createdAt);
      const bucket = series.get(key) || { calls: 0, emails: 0 };
      bucket[event.type === "call" ? "calls" : "emails"]++;
      series.set(key, bucket);
    }
    if (event.type !== "created") {
      const set = workedByRep.get(event.userId) || new Set<string>();
      set.add(event.prospectId);
      workedByRep.set(event.userId, set);
    }
  }
  for (const o of outreach) {
    if (!rows.has(o.userId)) continue;
    if (o.status === "replied") rows.get(o.userId)!.replies++;
    if (o.status === "meeting") addMeeting(o.userId, o.prospectId);
  }
  for (const n of notes) addMeeting(n.userId, n.prospectId);
  for (const p of prospects) {
    if (p.status === "meeting" && p.ownerId && p.updatedAt >= window.from && p.updatedAt <= window.to) addMeeting(p.ownerId, p.id);
  }

  for (const p of prospects) {
    if (p.ownerId && rows.has(p.ownerId) && p.status === "archived" && p.updatedAt >= window.from && p.updatedAt <= window.to) {
      rows.get(p.ownerId)!.notFit++;
    }
  }
  for (const [userId, set] of workedByRep) {
    if (rows.has(userId)) rows.get(userId)!.worked = set.size;
  }
  for (const [userId, set] of meetingsByRep) {
    if (rows.has(userId)) rows.get(userId)!.meetings = set.size;
  }

  const reps = [...rows.values()].sort((a, b) => b.meetings - a.meetings || b.calls - a.calls || a.name.localeCompare(b.name));
  const unassigned = prospects.filter((p) => !p.ownerId).length;

  const teamBase = reps.reduce((acc, r) => ({
    assigned: acc.assigned + r.assigned,
    worked: acc.worked + r.worked,
    calls: acc.calls + r.calls,
    emails: acc.emails + r.emails,
    replies: acc.replies + r.replies,
    meetings: acc.meetings + r.meetings,
    notFit: acc.notFit + r.notFit,
  }), { assigned: 0, worked: 0, calls: 0, emails: 0, replies: 0, meetings: 0, notFit: 0 });

  const timeseries: { date: string; calls: number; emails: number }[] = [];
  const dayCount = Math.max(1, Math.min(60, Math.ceil((window.to.getTime() - window.from.getTime()) / 86_400_000)));
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(window.from.getTime() + i * 86_400_000);
    const key = dayKey(d);
    const bucket = series.get(key) || { calls: 0, emails: 0 };
    timeseries.push({ date: key, ...bucket });
  }

  const outcomes = ["new", "researched", "contacted", "qualified", "meeting", "archived"].map((status) => ({
    status,
    label: STATUS_LABELS[status] || status,
    count: prospects.filter((p) => p.status === status).length,
  }));

  const campaignsPerformance = campaigns.map((c) => {
    const cProspects = prospects.filter((p) => p.campaignId === c.id);
    const cActivities = activities.filter((a) => a.campaignId === c.id);
    const cOutreach = outreach.filter((o) => o.campaignId === c.id);
    const cNotes = notes.filter((n) => n.campaignId === c.id);
    const meetingProspects = new Set<string>([
      ...cOutreach.filter((o) => o.status === "meeting").map((o) => o.prospectId),
      ...cNotes.map((n) => n.prospectId),
      ...cProspects.filter((p) => p.status === "meeting" && p.updatedAt >= window.from && p.updatedAt <= window.to).map((p) => p.id),
    ]);
    return {
      campaignId: c.id,
      name: c.name,
      leads: cProspects.length,
      assigned: cProspects.filter((p) => p.ownerId).length,
      calls: cActivities.filter((a) => a.type === "call").length,
      replies: cOutreach.filter((o) => o.status === "replied").length,
      meetings: meetingProspects.size,
      notFit: cProspects.filter((p) => p.status === "archived").length,
    };
  }).sort((a, b) => b.meetings - a.meetings || b.calls - a.calls || b.leads - a.leads);

  return {
    window,
    team: { ...finalize({ id: "team", name: "Team", email: "", role: "TEAM", ...teamBase }), unassigned },
    reps,
    timeseries,
    outcomes,
    campaignsPerformance,
    unassigned,
    members,
    campaigns,
  };
}

export const DASHBOARD_CSV_COLUMNS = [
  "Rep", "Email", "Role", "Leads assigned", "Leads worked", "Calls logged", "Emails",
  "Replies", "Meetings", "Not a fit", "Lead → call %", "Call → reply %", "Reply → meeting %",
];
