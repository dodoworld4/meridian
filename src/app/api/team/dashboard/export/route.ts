import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { accountForUser } from "@/lib/account";
import { computeDashboard, DASHBOARD_CSV_COLUMNS, resolveWindow } from "@/lib/team-metrics";
import { csvEscape } from "@/lib/csv";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

const query = z.object({
  range: z.enum(["today", "7d", "30d", "custom"]).catch("7d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  campaign: z.string().max(80).catch(""),
  rep: z.string().max(80).catch(""),
});

/** CSV export of the manager dashboard leaderboard — admin only, audited like other exports. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  const membership = await accountForUser(user.id);
  if (!membership || membership.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const limited = guard(req, { name: "team-dashboard-export", max: 20, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const { range, from, to, campaign, rep } = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const window = resolveWindow(range, from, to);
  const data = await computeDashboard({ accountId: membership.account.id, campaignId: campaign || null, repId: rep || null, window });

  const lines = [DASHBOARD_CSV_COLUMNS.map(csvEscape).join(",")];
  const row = (r: typeof data.reps[number]) => [
    r.name, r.email, r.role, String(r.assigned), String(r.worked), String(r.calls), String(r.emails),
    String(r.replies), String(r.meetings), String(r.notFit),
    r.leadToCall === null ? "" : String(r.leadToCall),
    r.callToReply === null ? "" : String(r.callToReply),
    r.replyToMeeting === null ? "" : String(r.replyToMeeting),
  ];
  for (const repRow of data.reps) lines.push(row(repRow).map(csvEscape).join(","));
  lines.push(row(data.team).map(csvEscape).join(","));

  const filename = `meridian-team-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
  await logAudit(user.id, AUDIT.CAMPAIGN_EXPORTED, `team dashboard (${data.reps.length} reps)`, req);
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
