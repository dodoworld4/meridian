"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Flame,
  Gauge,
  Mail,
  MessageSquare,
  PhoneCall,
  PieChart,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard, TierBadge, EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type CampaignSummaryDto, type CommandCenterDto, type StatsDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

/* Animated count-up hook */
function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function Kpi({ label, value, suffix, icon, accent, sub }: { label: string; value: number; suffix?: string; icon: React.ReactNode; accent?: boolean; sub?: string }) {
  const v = useCountUp(value);
  return (
    <StatCard
      label={label}
      value={<><span>{v}</span>{suffix && <span className="ml-0.5 text-base font-normal text-inkfaint">{suffix}</span>}</>}
      sub={sub}
      accent={accent}
      icon={icon}
    />
  );
}

const STAGE_ICONS: Record<string, React.ReactNode> = {
  Sourced: <Building2 className="h-3.5 w-3.5" />,
  Researched: <BrainCircuit className="h-3.5 w-3.5" />,
  Contacted: <PhoneCall className="h-3.5 w-3.5" />,
  Qualified: <CheckCircle2 className="h-3.5 w-3.5" />,
  Meetings: <CalendarCheck className="h-3.5 w-3.5" />,
};

const INTENT_LABELS: Record<string, { label: string; cls: string }> = {
  high_intent: { label: "High intent", cls: "bg-gold text-[var(--on-gold)]" },
  info: { label: "Info", cls: "bg-gold/40 text-ink" },
  not_now: { label: "Not now", cls: "bg-ink/15 text-inkmuted" },
  ooo: { label: "OOO", cls: "bg-ink/10 text-inkfaint" },
  negative: { label: "Declined", cls: "bg-destructive/40 text-destructive" },
};

const SOURCE_LABELS: Record<string, string> = { ai: "AI web", csv: "CSV", apollo: "Apollo", lusha: "Lusha", inbound: "Inbound", manual: "Manual" };

/**
 * CRM & Analytics — the dedicated statistics page.
 * Funnel, conversion rates, sources, intents, segments and per-campaign table.
 */
export default function CrmView({ navigate }: { navigate: (hash: string) => void }) {
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [command, setCommand] = useState<CommandCenterDto | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([api.getStats(), api.getCommandCenter(), api.listCampaigns()])
      .then(([s, c, list]) => {
        if (!alive) return;
        setStats(s.stats);
        setCommand(c);
        setCampaigns(list.campaigns);
      })
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const derived = useMemo(() => {
    if (!stats || !command) return null;
    const sent = Object.entries(command.totals.outreach).reduce((a, [, v]) => a + v, 0);
    const replies = command.totals.replies;
    const meetings = command.totals.meetings;
    const contacted = stats.contacted;
    const qualified = stats.qualified;
    return {
      sent,
      replies,
      meetings,
      replyRate: sent > 0 ? Math.round((replies / sent) * 100) : 0,
      meetingRate: qualified > 0 ? Math.round((meetings / qualified) * 100) : 0,
      researchRate: stats.prospects > 0 ? Math.round((stats.researched / stats.prospects) * 100) : 0,
      contactRate: stats.researched > 0 ? Math.round((contacted / stats.researched) * 100) : 0,
      qualifyRate: contacted > 0 ? Math.round((qualified / contacted) * 100) : 0,
      meetingFromQualified: qualified > 0 ? meetings / qualified : 0,
    };
  }, [stats, command]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  if (!stats || !command || !derived) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
        <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="CRM statistics unavailable" description="Could not load your pipeline data. Try refreshing the page." />
      </div>
    );
  }

  const funnel = stats.funnel;
  const totalTop = funnel[0]?.value || 0;
  const intents = Object.entries(command.totals.repliesByIntent || {}).filter(([, v]) => v > 0);
  const intentsTotal = intents.reduce((a, [, v]) => a + v, 0);
  const sources = Object.entries(stats.bySource).filter(([, v]) => v > 0);
  const sourcesTotal = sources.reduce((a, [, v]) => a + v, 0);
  const segments = [...(command.segments || [])].sort((a, b) => b.conversion - a.conversion).slice(0, 5);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">CRM &amp; ANALYTICS</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Revenue statistics</h1>
          <p className="mt-1.5 text-sm text-inkmuted">Every stage of your outbound pipeline — measured, not guessed.</p>
        </div>
        <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-wider text-gold">
          live data
        </Badge>
      </div>

      {/* KPI row */}
      <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Total leads" value={stats.prospects} icon={<Building2 className="h-3.5 w-3.5 text-inkfaint" />} sub={`${stats.campaigns} campaign${stats.campaigns === 1 ? "" : "s"}`} />
        <Kpi label="Hot leads" value={stats.hot} accent icon={<Flame className="h-3.5 w-3.5 text-gold" />} sub="score 85+" />
        <Kpi label="Emails in pipeline" value={derived.sent} icon={<Mail className="h-3.5 w-3.5 text-inkfaint" />} sub={`${command.totals.outreach.pending || 0} awaiting approval`} />
        <Kpi label="Replies" value={derived.replies} icon={<MessageSquare className="h-3.5 w-3.5 text-inkfaint" />} sub={`${derived.replyRate}% reply rate`} />
        <Kpi label="Meetings booked" value={derived.meetings} accent icon={<CalendarCheck className="h-3.5 w-3.5 text-gold" />} sub={`${derived.meetingRate}% of qualified`} />
        <Kpi label="Avg fit score" value={stats.avgScore} suffix="/100" icon={<Gauge className="h-3.5 w-3.5 text-inkfaint" />} sub="across all leads" />
      </div>

      {/* Funnel + conversion */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">PIPELINE FUNNEL</p>
            <TrendingUp className="h-3.5 w-3.5 text-inkfaint" />
          </div>
          <div className="mt-5 space-y-4">
            {funnel.map((f, i) => {
              const prev = i === 0 ? null : funnel[i - 1].value;
              const conv = prev !== null && prev > 0 ? Math.round((f.value / prev) * 100) : null;
              const width = totalTop > 0 ? Math.max((f.value / totalTop) * 100, 5) : 5;
              return (
                <div key={f.stage} className="relative">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-inkmuted">
                      <span className="text-gold">{STAGE_ICONS[f.stage] || <Activity className="h-3.5 w-3.5" />}</span>
                      {f.stage}
                    </span>
                    <span className="font-mono tabular-nums">
                      <span className="text-ink">{f.value}</span>
                      {i > 0 && conv !== null && (
                        <span className={cn("ml-2 rounded px-1.5 py-0.5 font-mono text-[10px]", conv >= 50 ? "bg-goldsoft text-gold" : conv > 0 ? "bg-ink/10 text-inkmuted" : "")}>
                          {conv}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/10">
                    <div
                      className={cn("h-full rounded-full bg-gradient-to-r from-gold to-gold2 transition-all duration-700", i === funnel.length - 1 && "shadow-[0_0_14px_rgba(139,92,246,0.45)]")}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  {i < funnel.length - 1 && prev !== null && prev > 0 && f.value > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-inkfaint">
                      <ArrowRight className="h-2.5 w-2.5" /> {prev} → {f.value} leads advance
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-center">
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-gold">{derived.researchRate}%</p>
              <p className="text-[10px] text-inkfaint">lead → researched</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-gold">{derived.qualifyRate}%</p>
              <p className="text-[10px] text-inkfaint">contacted → qualified</p>
            </div>
            <div>
              <p className="font-mono text-lg font-medium tabular-nums text-gold">{derived.replyRate}%</p>
              <p className="text-[10px] text-inkfaint">email → reply</p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {/* Reply intents */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label">REPLY INTENTS</p>
              <MessageSquare className="h-3.5 w-3.5 text-inkfaint" />
            </div>
            {intentsTotal === 0 ? (
              <p className="mt-4 text-xs text-inkfaint">No replies classified yet. Send emails, then simulate incoming replies inside a campaign.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {intents.map(([intent, count]) => {
                  const meta = INTENT_LABELS[intent] || { label: intent, cls: "bg-ink/10 text-inkmuted" };
                  const pct = Math.round((count / intentsTotal) * 100);
                  return (
                    <div key={intent} className="flex items-center gap-3">
                      <span className={cn("w-24 flex-none rounded px-2 py-1 text-center font-mono text-[10px] uppercase tracking-wider", meta.cls)}>{meta.label}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                        <div className="h-full rounded-full bg-gold/70 transition-all duration-700" style={{ width: `${Math.max(pct, 4)}%` }} />
                      </div>
                      <span className="w-12 text-right font-mono text-xs tabular-nums text-inkfaint">{count} · {pct}%</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sources */}
          <div className="glass rounded-xl p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label">LEAD SOURCES</p>
              <PieChart className="h-3.5 w-3.5 text-inkfaint" />
            </div>
            {sourcesTotal === 0 ? (
              <p className="mt-4 text-xs text-inkfaint">No leads sourced yet.</p>
            ) : (
              <div className="mt-4 flex h-[104px] items-end gap-2">
                {sources.map(([src, count], i) => {
                  const pct = (count / sourcesTotal) * 100;
                  return (
                    <div key={src} className="group flex flex-1 flex-col items-center gap-1" title={`${SOURCE_LABELS[src] || src}: ${count}`}>
                      <span className="font-mono text-[10px] tabular-nums text-inkfaint">{count}</span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className={cn("w-full rounded-t-md transition-all duration-700", i % 2 === 0 ? "bg-gold/80" : "bg-gold2/70")}
                          style={{ height: `${Math.max(pct, 6)}%` }}
                        />
                      </div>
                      <span className="text-center font-mono text-[8.5px] leading-tight text-inkfaint">{SOURCE_LABELS[src] || src}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Segments + score spread */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">TOP INDUSTRY SEGMENTS</p>
            <Target className="h-3.5 w-3.5 text-inkfaint" />
          </div>
          {segments.length === 0 ? (
            <p className="mt-4 text-xs text-inkfaint">Research some leads to see segment performance.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {segments.map((s) => (
                <div key={s.industry} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink/[0.02] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium tracking-tight">{s.industry}</p>
                    <p className="text-[10px] text-inkfaint">{s.researched} of {s.total} researched</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(s.conversion, 4)}%` }} />
                    </div>
                    <span className="w-10 text-right font-mono text-xs tabular-nums text-gold">{s.conversion}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass rounded-xl p-5">
          <p className="mono-label">FIT SCORE SPREAD</p>
          <div className="mt-4 flex h-[140px] items-stretch gap-2.5">
            {stats.scoreDistribution.map((d) => {
              const max = Math.max(...stats.scoreDistribution.map((x) => x.count), 1);
              const pct = Math.max((d.count / max) * 100, d.count > 0 ? 8 : 3);
              const isHot = d.bucket === "85-100";
              return (
                <div key={d.bucket} className="flex flex-1 flex-col items-center gap-1.5" title={`${d.label}: ${d.count}`}>
                  <span className={cn("font-mono text-[10px] tabular-nums", isHot && d.count > 0 ? "text-gold" : "text-inkfaint")}>{d.count || ""}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div className={cn("w-full rounded-t-md transition-all duration-700", isHot ? "bg-gradient-to-t from-gold to-gold2" : "bg-ink/15")} style={{ height: `${pct}%` }} />
                  </div>
                  <span className="font-mono text-[8.5px] text-inkfaint">{d.bucket}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[10px] text-inkfaint">85+ = call today · 65-84 = call this week · below 65 = nurture</p>
        </div>
      </div>

      {/* Weekly + memory strip */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">LEADS ADDED · LAST 7 DAYS</p>
            <CalendarCheck className="h-3.5 w-3.5 text-inkfaint" />
          </div>
          <div className="mt-4 flex h-[120px] items-stretch gap-1.5">
            {stats.weekly.map((d, i) => {
              const max = Math.max(...stats.weekly.map((x) => x.count), 1);
              const pct = Math.max((d.count / max) * 100, d.count > 0 ? 10 : 4);
              const isToday = i === stats.weekly.length - 1;
              return (
                <div key={`${d.day}-${i}`} className="flex flex-1 flex-col items-center gap-1.5" title={`${d.count} leads`}>
                  <span className={cn("font-mono text-[10px] tabular-nums", isToday && d.count > 0 ? "text-gold" : "text-inkfaint")}>{d.count || ""}</span>
                  <div className="flex w-full flex-1 items-end">
                    <div className={cn("w-full rounded-t-md transition-all", isToday && d.count > 0 ? "bg-gold/80" : "bg-ink/15")} style={{ height: `${pct}%` }} />
                  </div>
                  <span className="font-mono text-[8.5px] text-inkfaint">{d.day.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">SALES MEMORY SIGNALS</p>
            <BrainCircuit className="h-3.5 w-3.5 text-inkfaint" />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-gold">What resonates</p>
              <ul className="mt-2 space-y-1.5">
                {command.memory.resonate.slice(0, 3).map((m, i) => (
                  <li key={i} className="line-clamp-2 text-xs leading-relaxed text-inkmuted">· {m}</li>
                ))}
                {command.memory.resonate.length === 0 && <li className="text-xs text-inkfaint">Log meetings to collect patterns.</li>}
              </ul>
            </div>
            <div className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[color:var(--amber)]">What stalls deals</p>
              <ul className="mt-2 space-y-1.5">
                {command.memory.stalling.slice(0, 3).map((m, i) => (
                  <li key={i} className="line-clamp-2 text-xs leading-relaxed text-inkmuted">· {m}</li>
                ))}
                {command.memory.stalling.length === 0 && <li className="text-xs text-inkfaint">No stalls detected yet.</li>}
              </ul>
            </div>
          </div>
          <p className="mt-3 text-[10px] text-inkfaint">Mined from {command.memory.meetingCount} AI-summarized meeting{command.memory.meetingCount === 1 ? "" : "s"} across all campaigns.</p>
        </div>
      </div>

      {/* Per-campaign table */}
      <div className="glass mt-4 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <p className="mono-label">CAMPAIGN PERFORMANCE</p>
          <Button variant="ghost" size="sm" className="text-inkmuted" onClick={() => navigate("#/app/campaigns")}>
            Manage campaigns
          </Button>
        </div>
        {campaigns === null || campaigns.length === 0 ? (
          <p className="mt-4 text-xs text-inkfaint">No campaigns yet.</p>
        ) : (
          <div className="mt-4 max-h-[420px] overflow-y-auto rounded-lg border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line bg-ink/[0.03] text-left">
                  {["Campaign", "Leads", "Hot", "Researched", "Contacted", "Avg score", ""].map((h) => (
                    <th key={h} className="px-3.5 py-2.5 font-mono text-[9.5px] font-medium uppercase tracking-widest text-inkfaint">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id} className="border-b border-line/60 transition-colors last:border-0 hover:bg-ink/[0.03]">
                    <td className="max-w-[220px] px-3.5 py-3">
                      <button type="button" onClick={() => navigate(`#/app/campaigns/${c.id}`)} className="truncate text-left font-medium tracking-tight hover:text-gold focus-visible:outline-2 focus-visible:outline-ring">
                        {c.name}
                      </button>
                      <div className="mt-1"><TierBadge tier={c.hot > 0 ? "hot" : "warm"} /></div>
                    </td>
                    <td className="px-3.5 py-3 font-mono tabular-nums text-inkmuted">{c.prospectCount}</td>
                    <td className="px-3.5 py-3 font-mono tabular-nums text-gold">{c.hot}</td>
                    <td className="px-3.5 py-3 font-mono tabular-nums text-inkmuted">{c.researched}</td>
                    <td className="px-3.5 py-3 font-mono tabular-nums text-inkmuted">{c.contacted}</td>
                    <td className="px-3.5 py-3 font-mono tabular-nums text-inkmuted">{c.avgScore || "—"}</td>
                    <td className="px-3.5 py-3 text-right">
                      <ArrowRight className="ml-auto h-3.5 w-3.5 text-inkfaint" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
