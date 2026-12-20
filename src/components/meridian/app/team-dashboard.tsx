"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  BarChart3,
  CalendarRange,
  Download,
  Loader2,
  PhoneCall,
  Users,
  X,
  Target,
  Reply,
  Archive,
  Gauge,
  Flame,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Spinner, StatusBadge, ScoreChip } from "@/components/meridian/app/ui-bits";
import { api, type RepDetailDto, type TeamDashboardDto, type TeamDashboardRep } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const selectClass = "h-9 min-w-0 rounded-md border border-line bg-bgbg px-3 text-sm text-ink";

const RANGES: { key: string; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "custom", label: "Custom" },
];

const LEADER_COLUMNS: { key: keyof TeamDashboardRep | "name"; label: string; numeric: boolean; hint?: string }[] = [
  { key: "name", label: "Rep", numeric: false },
  { key: "assigned", label: "Assigned", numeric: true, hint: "Leads currently owned" },
  { key: "worked", label: "Worked", numeric: true, hint: "Leads with at least one logged activity" },
  { key: "calls", label: "Calls", numeric: true },
  { key: "emails", label: "Emails", numeric: true },
  { key: "replies", label: "Replies", numeric: true },
  { key: "meetings", label: "Meetings", numeric: true },
  { key: "notFit", label: "Not a fit", numeric: true },
  { key: "leadToCall", label: "Lead → call", numeric: true },
  { key: "callToReply", label: "Call → reply", numeric: true },
  { key: "replyToMeeting", label: "Reply → meeting", numeric: true },
];

export default function TeamDashboard({ navigate }: { navigate: (hash: string) => void }) {
  const [range, setRange] = useState("7d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [campaign, setCampaign] = useState("");
  const [rep, setRep] = useState("");
  const [data, setData] = useState<TeamDashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sortKey, setSortKey] = useState<keyof TeamDashboardRep | "name">("meetings");
  const [sortAsc, setSortAsc] = useState(false);
  const [openRepId, setOpenRepId] = useState<string | null>(null);
  const [repDetail, setRepDetail] = useState<RepDetailDto | null>(null);
  const [repLoading, setRepLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback((stillHere: () => boolean) => {
    setLoading(true);
    setLoadError("");
    return api
      .getTeamDashboard({ range, from: range === "custom" ? from : undefined, to: range === "custom" ? to : undefined, campaign, rep })
      .then((d) => {
        if (stillHere()) {
          setData(d);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (stillHere()) {
          setLoadError(err instanceof Error ? err.message : "Could not load the dashboard.");
          setLoading(false);
        }
      });
  }, [range, from, to, campaign, rep]);

  useEffect(() => {
    let active = true;
    void load(() => active);
    return () => {
      active = false;
    };
  }, [load]);

  function toggleSort(key: keyof TeamDashboardRep | "name") {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === "name");
    }
  }

  const reps = useMemo(() => {
    if (!data) return [];
    const rows = [...data.reps];
    rows.sort((a, b) => {
      if (sortKey === "name") return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      const av = (a[sortKey] as number | null) ?? 0;
      const bv = (b[sortKey] as number | null) ?? 0;
      return sortAsc ? av - bv : bv - av;
    });
    return rows;
  }, [data, sortKey, sortAsc]);

  function openRep(id: string) {
    if (openRepId === id) {
      setOpenRepId(null);
      setRepDetail(null);
      return;
    }
    setOpenRepId(id);
    setRepDetail(null);
    setRepLoading(true);
    api
      .getRepDetail(id, { range, from: range === "custom" ? from : undefined, to: range === "custom" ? to : undefined, campaign })
      .then(setRepDetail)
      .catch(() => setRepDetail(null))
      .finally(() => setRepLoading(false));
  }

  async function exportCsv() {
    setExporting(true);
    try {
      await api.exportTeamDashboardCsv({ range, from: range === "custom" ? from : undefined, to: range === "custom" ? to : undefined, campaign, rep });
    } catch {
      /* toast-free: the dashboard stays usable if the export fails */
    } finally {
      setExporting(false);
    }
  }

  if (loading && !data) {
    return <div className="flex items-center justify-center py-32"><Spinner className="text-gold" /></div>;
  }
  if (loadError && !data) {
    return <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8"><EmptyState icon={<BarChart3 className="h-5 w-5" />} title="Dashboard unavailable" description={loadError} /></div>;
  }
  if (!data) return null;

  const team = data.team;
  const noMembers = data.members.length === 0;
  const hasData = team.assigned > 0 || team.calls > 0 || team.emails > 0 || team.replies > 0 || team.meetings > 0;
  const campaignName = data.campaigns.find((c) => c.id === campaign)?.name;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">TEAM</p>
          <h1 className="mt-2 text-[clamp(22px,2.4vw,30px)] font-semibold tracking-[-0.02em] text-ink">Team Dashboard</h1>
          <p className="mt-1.5 text-sm text-inkmuted">
            {data.window.label}
            {campaignName ? ` · ${campaignName}` : " · All campaigns"}
            {rep ? ` · ${data.members.find((m) => m.id === rep)?.name || "One rep"}` : ""}
          </p>
        </div>
        <Button variant="outline" className="bg-panel" onClick={() => void exportCsv()} disabled={exporting}>
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="campaign-tools mt-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel p-1" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                range === r.key ? "bg-goldsoft font-medium text-gold" : "text-inkmuted hover:text-ink"
              )}
              aria-pressed={range === r.key}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range === "custom" && (
          <span className="flex items-center gap-1.5">
            <CalendarRange className="h-4 w-4 text-inkfaint" aria-hidden />
            <Input type="date" aria-label="From date" className="h-9 w-[150px]" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label="To date" className="h-9 w-[150px]" value={to} onChange={(e) => setTo(e.target.value)} />
          </span>
        )}
        <select className={selectClass} aria-label="Campaign filter" value={campaign} onChange={(e) => setCampaign(e.target.value)}>
          <option value="">All campaigns</option>
          {data.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={selectClass} aria-label="Rep filter" value={rep} onChange={(e) => setRep(e.target.value)}>
          <option value="">All reps</option>
          {data.members.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}{m.accountRole === "MEMBER" ? "" : " (admin)"}</option>)}
        </select>
        {(campaign || rep || range !== "7d") && (
          <Button size="sm" variant="ghost" className="h-9 text-inkmuted" onClick={() => { setCampaign(""); setRep(""); setRange("7d"); setFrom(""); setTo(""); }}>
            <X className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      {noMembers ? (
        <div className="mt-8">
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No teammates yet"
            description="Invite reps from Settings → Team access. Their calls, replies and meetings will show up here once they start working leads."
            action={<Button onClick={() => navigate("#/app/settings")}>Open team settings</Button>}
          />
        </div>
      ) : !hasData ? (
        <div className="mt-8">
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title="No activity in this window"
            description="Once you assign leads and reps log calls, emails and replies, the team funnel, leaderboard and charts fill in with real numbers."
            action={<Button onClick={() => navigate("#/app/campaigns")}>Go to campaigns</Button>}
          />
        </div>
      ) : (
        <>
          {/* Team KPI row */}
          <div className="workspace-stagger mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <Kpi icon={<Users className="h-3.5 w-3.5 text-inkfaint" />} label="Leads assigned" value={team.assigned} sub={data.unassigned > 0 ? `${data.unassigned} unassigned in pool` : "all leads owned"} />
            <Kpi icon={<Activity className="h-3.5 w-3.5 text-inkfaint" />} label="Leads worked" value={team.worked} sub="at least one logged activity" />
            <Kpi icon={<PhoneCall className="h-3.5 w-3.5 text-inkfaint" />} label="Calls logged" value={team.calls} sub={`${team.emails} emails`} />
            <Kpi icon={<Reply className="h-3.5 w-3.5 text-inkfaint" />} label="Replies" value={team.replies} sub={pctLabel(team.callToReply, "of calls")} />
            <Kpi icon={<Flame className="h-3.5 w-3.5 text-gold" />} label="Meetings" value={team.meetings} sub={pctLabel(team.replyToMeeting, "of replies")} accent />
            <Kpi icon={<Archive className="h-3.5 w-3.5 text-inkfaint" />} label="Not a fit" value={team.notFit} sub={pctLabel(team.leadToCall, "lead → call")} />
          </div>

          {/* Charts */}
          <div className="mt-6 grid gap-3 lg:grid-cols-3">
            <ActivityChart series={data.timeseries} />
            <MeetingsByRep reps={reps} onPick={openRep} />
            <OutcomesChart outcomes={data.outcomes} />
          </div>

          {/* Leaderboard */}
          <section className="mt-8">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold tracking-tight">Leaderboard</h2>
              <p className="text-xs text-inkfaint">Click a row for the rep&apos;s leads and activity</p>
            </div>
            <div className="glass mt-3 overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    {LEADER_COLUMNS.map((col) => (
                      <th key={col.key} className={cn("whitespace-nowrap px-3 py-2.5 font-medium", col.numeric && "text-right")}>
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className={cn("inline-flex items-center gap-1 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring", sortKey === col.key ? "text-gold" : "text-inkfaint")}
                          title={col.hint}
                          aria-label={`Sort by ${col.label}`}
                        >
                          {col.label}
                          <ArrowUpDown className="h-3 w-3" aria-hidden />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reps.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => openRep(r.id)}
                      className={cn(
                        "cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-goldsoft/40",
                        openRepId === r.id && "bg-goldsoft/60"
                      )}
                    >
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-ink">{r.name}</span>
                        {r.role === "MEMBER" ? (
                          <span className="ml-2 rounded-full bg-ink/5 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-inkfaint">rep</span>
                        ) : (
                          <span className="ml-2 rounded-full bg-goldsoft px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-gold">admin</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.assigned}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.worked}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.calls}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.emails}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.replies}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">{r.meetings}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{r.notFit}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{r.leadToCall === null ? "—" : `${r.leadToCall}%`}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{r.callToReply === null ? "—" : `${r.callToReply}%`}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{r.replyToMeeting === null ? "—" : `${r.replyToMeeting}%`}</td>
                    </tr>
                  ))}
                  <tr className="bg-ink/[0.03]">
                    <td className="px-3 py-2.5 font-medium text-ink">Team total</td>
                    {(["assigned", "worked", "calls", "emails", "replies", "meetings", "notFit"] as const).map((key) => (
                      <td key={key} className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">{team[key]}</td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{team.leadToCall === null ? "—" : `${team.leadToCall}%`}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{team.callToReply === null ? "—" : `${team.callToReply}%`}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkfaint">{team.replyToMeeting === null ? "—" : `${team.replyToMeeting}%`}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Rep drill-down */}
          {openRepId && (
            <section className="mt-6">
              {repLoading ? (
                <div className="flex justify-center py-10"><Spinner className="text-gold" /></div>
              ) : repDetail ? (
                <div className="glass rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold tracking-tight">{repDetail.rep.name || repDetail.rep.email}</h3>
                      <p className="text-xs text-inkmuted">
                        {repDetail.metrics
                          ? `${repDetail.metrics.assigned} leads assigned · ${repDetail.metrics.calls} calls · ${repDetail.metrics.meetings} meetings in ${repDetail.window.label.toLowerCase()}`
                          : `No activity in ${repDetail.window.label.toLowerCase()}`}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => { setOpenRepId(null); setRepDetail(null); }}>
                      <X className="h-3.5 w-3.5" /> Close
                    </Button>
                  </div>
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <div>
                      <p className="mono-label text-[9px]">LEADS ({repDetail.leads.length})</p>
                      <div className="mt-2 max-h-[320px] space-y-2 overflow-y-auto pr-1">
                        {repDetail.leads.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-line2 px-3 py-6 text-center text-xs text-inkmuted">No leads assigned in this window or campaign.</p>
                        ) : (
                          repDetail.leads.map((lead) => (
                            <button
                              key={lead.id}
                              type="button"
                              onClick={() => navigate(`#/app/campaigns/${lead.campaign.id}`)}
                              className="flex w-full items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-goldline hover:bg-goldsoft/30 focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-ink">{lead.name}</span>
                                <span className="block truncate text-xs text-inkfaint">{[lead.title, lead.company].filter(Boolean).join(" · ") || lead.campaign.name}</span>
                              </span>
                              <span className="flex flex-none items-center gap-2">
                                <ScoreChip score={lead.score} />
                                <StatusBadge status={lead.status} />
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="mono-label text-[9px]">RECENT ACTIVITY</p>
                      <div className="mt-2 max-h-[320px] space-y-2 overflow-y-auto pr-1">
                        {repDetail.activity.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-line2 px-3 py-6 text-center text-xs text-inkmuted">No activity logged in this window yet.</p>
                        ) : (
                          repDetail.activity.map((event) => (
                            <div key={event.id} className="rounded-lg border border-line px-3 py-2">
                              <p className="text-xs leading-relaxed text-inkmuted">
                                <span className="font-medium text-ink">{event.prospect.name}</span>
                                {event.prospect.company ? ` · ${event.prospect.company}` : ""} — {event.message || event.type}
                              </p>
                              <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                                {event.type} · {new Date(event.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState icon={<Users className="h-5 w-5" />} title="Could not load this rep" description="Close and pick the row again to retry." />
              )}
            </section>
          )}

          {/* Campaign performance */}
          {data.campaignsPerformance.length > 0 && (
            <section className="mt-8">
              <h2 className="font-semibold tracking-tight">Campaign performance</h2>
              <p className="mt-1 text-xs text-inkmuted">Which campaigns book the most meetings.</p>
              <div className="glass mt-3 overflow-x-auto rounded-2xl">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left">
                      <th className="px-3 py-2.5 font-medium text-inkfaint">Campaign</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Leads</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Assigned</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Calls</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Replies</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Meetings</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Not a fit</th>
                      <th className="px-3 py-2.5 text-right font-medium text-inkfaint">Meetings share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.campaignsPerformance.map((c) => {
                      const share = team.meetings > 0 ? Math.round((c.meetings / team.meetings) * 100) : 0;
                      return (
                        <tr key={c.campaignId} className="border-b border-line/60 last:border-0">
                          <td className="px-3 py-2.5">
                            <button type="button" onClick={() => navigate(`#/app/campaigns/${c.campaignId}`)} className="font-medium text-ink hover:text-gold focus-visible:outline-2 focus-visible:outline-ring">
                              {c.name}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{c.leads}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{c.assigned}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{c.calls}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{c.replies}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">{c.meetings}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-inkmuted">{c.notFit}</td>
                          <td className="px-3 py-2.5 text-right">
                            <span className="inline-flex items-center gap-2">
                              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ink/10">
                                <span className="block h-full rounded-full bg-gold" style={{ width: `${share}%` }} />
                              </span>
                              <span className="font-mono text-[11px] tabular-nums text-inkfaint">{share}%</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Charts — bespoke SVG, same visual language as the overview charts   */
/* ------------------------------------------------------------------ */

function Kpi({ icon, label, value, sub, accent }: { icon: React.ReactNode; label: string; value: number; sub?: string; accent?: boolean }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <span className="mono-label text-[9.5px]">{label}</span>
        {icon}
      </div>
      <p className={cn("mt-1.5 font-mono text-2xl font-medium tabular-nums", accent && value > 0 ? "text-gold" : "text-ink")}>{value}</p>
      {sub && <p className="mt-0.5 text-[10.5px] text-inkfaint">{sub}</p>}
    </div>
  );
}

function pctLabel(rate: number | null, suffix: string) {
  return rate === null ? "no data yet" : `${rate}% ${suffix}`;
}

function ActivityChart({ series }: { series: { date: string; calls: number; emails: number }[] }) {
  const peak = Math.max(1, ...series.map((d) => Math.max(d.calls, d.emails)));
  const total = series.reduce((sum, d) => sum + d.calls + d.emails, 0);
  const pointPath = (pick: (d: { date: string; calls: number; emails: number }) => number) =>
    series
      .map((d, i) => {
        const x = 14 + (i * 300) / Math.max(1, series.length - 1);
        const y = 96 - (pick(d) / peak) * 78;
        return `${i ? "L" : "M"}${x} ${y}`;
      })
      .join(" ");
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className="mono-label text-[9px]">ACTIVITY OVER TIME</p>
        <span className="font-mono text-[10px] tabular-nums text-inkfaint">{total} logged</span>
      </div>
      {total === 0 ? (
        <p className="mt-6 text-xs text-inkmuted">No calls or emails logged in this window.</p>
      ) : (
        <>
          <svg viewBox="0 0 328 104" preserveAspectRatio="none" className="mt-4 h-[110px] w-full" aria-hidden="true">
            {[14, 40, 68, 96].map((y) => <path key={y} d={`M0 ${y}H328`} stroke="var(--line)" strokeDasharray="3 4" fill="none" />)}
            <path d={pointPath((d) => d.emails)} fill="none" stroke="var(--inkfaint)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            <path d={pointPath((d) => d.calls)} fill="none" stroke="var(--gold)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="mt-1.5 flex items-center gap-4 text-[10px] text-inkfaint">
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-gold" /> Calls</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-inkfaint" /> Emails</span>
            <span className="ml-auto">{series[0]?.date} → {series[series.length - 1]?.date}</span>
          </div>
        </>
      )}
    </div>
  );
}

function MeetingsByRep({ reps, onPick }: { reps: TeamDashboardRep[]; onPick: (id: string) => void }) {
  const max = Math.max(1, ...reps.map((r) => r.meetings));
  return (
    <div className="glass rounded-2xl p-5">
      <p className="mono-label text-[9px]">MEETINGS BY REP</p>
      {reps.every((r) => r.meetings === 0) ? (
        <p className="mt-6 text-xs text-inkmuted">No meetings booked yet in this window.</p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {reps.map((r) => (
            <button key={r.id} type="button" onClick={() => onPick(r.id)} className="group flex w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-ring" aria-label={`${r.name}: ${r.meetings} meetings`}>
              <span className="w-24 truncate text-xs text-inkmuted group-hover:text-ink">{r.name}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                <span className={cn("block h-full rounded-full", r.meetings > 0 ? "bg-gold" : "bg-transparent")} style={{ width: `${(r.meetings / max) * 100}%` }} />
              </span>
              <span className="w-6 text-right font-mono text-[11px] tabular-nums text-ink">{r.meetings}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OutcomesChart({ outcomes }: { outcomes: { status: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...outcomes.map((o) => o.count));
  const total = outcomes.reduce((sum, o) => sum + o.count, 0);
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className="mono-label text-[9px]">OUTCOMES BREAKDOWN</p>
        <Gauge className="h-3.5 w-3.5 text-inkfaint" />
      </div>
      {total === 0 ? (
        <p className="mt-6 text-xs text-inkmuted">No leads in scope yet.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {outcomes.map((o) => (
            <div key={o.status} className="flex items-center gap-3">
              <span className="w-28 truncate text-xs text-inkmuted">{o.label}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                <span
                  className={cn("block h-full rounded-full", o.status === "meeting" ? "bg-gold" : o.status === "archived" ? "bg-ink/25" : "bg-ink/40")}
                  style={{ width: `${(o.count / max) * 100}%` }}
                />
              </span>
              <span className="w-8 text-right font-mono text-[11px] tabular-nums text-ink">{o.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
