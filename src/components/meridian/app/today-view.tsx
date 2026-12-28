"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Brain,
  BrainCircuit,
  CalendarCheck,
  ChevronRight,
  CornerDownRight,
  Flame,
  ListChecks,
  NotebookPen,
  PhoneCall,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { TodayCalls } from "./today-calls";
import ResearchHandoffCard from "./research-handoff-card";
import { api, type CampaignSummaryDto, type PlanDto, type ProspectDto, type SignalDto, type StatsDto, type UserDto } from "@/lib/client-api";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { cn } from "@/lib/utils";

type CallRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "score" | "status" | "briefPending" | "watchedAt" | "outcome" | "recentSignal"
> & { campaign: { id: string; name: string }; canEdit: boolean };

type BriefsUsage = { briefsUsed: number; briefLimit: number; plan: string; active?: boolean } | null;

/** Navigate target shared by the intelligence rail. */
type Navigate = (hash: string) => void;

/* ------------------------------------------------------------------ */
/* Rate semantics — Nooks-style color coding: green when healthy,      */
/* red when weak, neutral in between.                                  */
/* ------------------------------------------------------------------ */

type RateLevel = "high" | "mid" | "low";
type Rate = { pct: number | null; level: RateLevel };

function rateOf(value: number, total: number, good: number, ok: number): Rate {
  if (total <= 0 || value < 0) return { pct: null, level: "mid" };
  const pct = Math.round((value / total) * 100);
  return { pct, level: pct >= good ? "high" : pct >= ok ? "mid" : "low" };
}

function RateChip({ rate, className }: { rate: Rate; className?: string }) {
  return (
    <span className={cn("ws-rate", className)} data-level={rate.level}>
      {rate.pct === null ? "—" : `${rate.pct}%`}
    </span>
  );
}

/** Ghosted preview of what the workspace looks like once there is data. */
export function GhostPreview({ variant }: { variant: "brief" | "chart" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none mt-5 select-none opacity-45 [filter:blur(0.6px)]">
      {variant === "brief" ? (
        <div className="rounded-2xl border border-line bg-panel p-4 text-left">
          <div className="flex items-center justify-between">
            <div className="h-3 w-32 rounded bg-ink/10" />
            <div className="h-6 w-12 rounded-full bg-gold/30" />
          </div>
          <div className="mt-3 space-y-2">
            <div className="h-2.5 w-3/4 rounded bg-ink/10" />
            <div className="h-2.5 w-2/3 rounded bg-ink/10" />
            <div className="h-2.5 w-1/2 rounded bg-ink/10" />
          </div>
          <div className="mt-4 flex gap-2">
            <div className="h-7 w-24 rounded-full bg-ink/10" />
            <div className="h-7 w-24 rounded-full bg-ink/10" />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((card) => (
            <div key={card} className="rounded-2xl border border-line bg-panel p-4">
              <div className="h-2.5 w-20 rounded bg-ink/10" />
              <div className="mt-4 flex h-20 items-end gap-2">
                {[40, 70, 55, 90, 60].map((height, bar) => (
                  <div key={bar} className="flex-1 rounded-t bg-gold/25" style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Home — a Nooks-style overview dashboard: KPI strip, conversion      */
/* funnel, color-coded campaign performance table, call queue, weekly  */
/* timeline, live research, and the signals feed.                      */
/* ------------------------------------------------------------------ */

export function TodayView({
  user,
  navigate,
  accountUsage,
  onUsageChanged,
}: {
  user: UserDto;
  navigate: Navigate;
  accountUsage: BriefsUsage;
  onUsageChanged?: () => void;
}) {
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);
  const [rows, setRows] = useState<CallRow[] | null>(null);
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [signals, setSignals] = useState<SignalDto[] | null>(null);
  const [busy, setBusy] = useState<"sample" | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [campaignResult, prospectResult, statsResult] = await Promise.all([
      api.listCampaigns().catch(() => ({ campaigns: [] as CampaignSummaryDto[] })),
      fetch("/api/prospects/workspace?filter=all&page=1", { cache: "no-store" })
        .then(async (response) => (response.ok ? response.json() : { prospects: [], total: 0 }))
        .catch(() => ({ prospects: [], total: 0 })),
      api.getStats().catch(() => null),
    ]);
    setCampaigns(campaignResult.campaigns);
    setRows(prospectResult.prospects ?? []);
    if (statsResult) setStats(statsResult.stats);
  }, []);

  useEffect(() => {
    // Async fetch-on-mount: setStates run after `await`, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /* New buying signals: read-only merge from the first few open campaigns.
     Refresh is never triggered from Home — it consumes provider credits. */
  useEffect(() => {
    if (!campaigns) return;
    const targets = campaigns.filter((campaign) => campaign.status !== "archived").slice(0, 3);
    let alive = true;
    Promise.all(targets.map((campaign) => api.getSignals(campaign.id).catch(() => null)))
      .then((results) => {
        if (!alive) return;
        const merged = results.flatMap((result) => result?.signals ?? []);
        merged.sort((a, b) => (b.detectedAt || "").localeCompare(a.detectedAt || ""));
        setSignals(merged.slice(0, 6));
      })
      .catch(() => {
        if (alive) setSignals([]);
      });
    return () => {
      alive = false;
    };
  }, [campaigns]);

  async function toggleSample(action: "add" | "remove") {
    if (busy) return;
    setBusy("sample");
    setNotice("");
    try {
      const response = await fetch("/api/sample-workspace", { method: action === "add" ? "POST" : "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not update the sample workspace.");
      setNotice(
        action === "add"
          ? "Sample workspace added — fictional leads with full briefs, no briefs charged."
          : "Sample workspace removed.",
      );
      await load();
      onUsageChanged?.();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not update the sample workspace.");
    } finally {
      setBusy(null);
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (user.name || user.email).split(" ")[0];
  const loading = campaigns === null || rows === null;
  const sampleCampaign = campaigns?.find((campaign) => campaign.isSample);
  const hasRealCampaign = Boolean(campaigns?.some((campaign) => !campaign.isSample));
  const activeCampaigns = (campaigns ?? []).filter((campaign) => campaign.status !== "archived");
  const researching = (rows ?? []).filter((row) => row.briefPending).length;
  const researched = stats?.researched ?? activeCampaigns.reduce((acc, campaign) => acc + campaign.researched, 0);
  const hot = stats?.hot ?? activeCampaigns.reduce((acc, campaign) => acc + campaign.hot, 0);
  const contactedFallback = (rows ?? []).filter((row) => row.status === "contacted" || row.status === "qualified").length;

  const summaryParts: string[] = [];
  if (hot > 0) summaryParts.push(`${hot} hot lead${hot === 1 ? "" : "s"}`);
  if (researching > 0) summaryParts.push(`${researching} brief${researching === 1 ? "" : "s"} being researched`);
  else if (researched > 0) summaryParts.push(`${researched} researched lead${researched === 1 ? "" : "s"}`);
  const summaryLine = summaryParts.length
    ? `You have ${summaryParts.join(" and ")} in the workspace.`
    : "Create a campaign or load the sample workspace to see Meridian work.";

  return (
    <div className="ws-page">
      <div className="ws-page-inner">
        <header className="ws-hero">
          <div className="min-w-0">
            <p className="ws-hero-kicker">
              <span className="ws-live-dot" aria-hidden="true" />
              {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
              {activeCampaigns.length > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span>{activeCampaigns.length} active campaign{activeCampaigns.length === 1 ? "" : "s"}</span>
                </>
              )}
            </p>
            <h1 className="ws-hero-title">
              {greeting}, <span className="desk-voice">{firstName}</span>.
            </h1>
            <p className="ws-hero-sub">
              {summaryParts.length ? (
                <>
                  <span>You have</span>
                  {hot > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate("#/app/prospects")}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--heat-line)] bg-[var(--heat-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--heat)] transition-colors hover:border-[#f59e0b]"
                    >
                      <Flame className="size-3" aria-hidden="true" />
                      {hot} hot lead{hot === 1 ? "" : "s"}
                    </button>
                  )}
                  {researching > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-goldline bg-goldsoft px-2 py-0.5 text-xs font-semibold text-gold2">
                      <Spinner className="size-3 text-gold" />
                      {researching} brief{researching === 1 ? "" : "s"} researching
                    </span>
                  ) : researched > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-2 py-0.5 text-xs font-medium text-inkmuted">
                      {researched} researched
                    </span>
                  ) : null}
                  <span>ready in your workspace.</span>
                </>
              ) : (
                <span>{summaryLine}</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-10 rounded-lg border-line2 bg-panel px-3.5 text-[13px] font-semibold text-ink hover:bg-bgbg" onClick={() => navigate("#/app/prospects")}>
              <ListChecks className="h-4 w-4 text-inkmuted" /> Work the call list
            </Button>
            <Button className="h-10 rounded-lg px-4 text-[13px] font-semibold shadow-sm" onClick={() => navigate("#/app/new")}>
              <Plus className="h-4 w-4" /> New campaign
            </Button>
          </div>
        </header>

        {notice && (
          <p role="status" className="mt-4 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-inkmuted">
            {notice}
          </p>
        )}

        <div className="mt-4 empty:hidden"><ResearchHandoffCard navigate={navigate} /></div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner className="text-gold" />
          </div>
        ) : (
          <>
            {!hasRealCampaign && !sampleCampaign && rows.length === 0 && (
              <WelcomeRail
                navigate={navigate}
                busy={busy === "sample"}
                onAddSample={() => void toggleSample("add")}
                briefLimit={accountUsage?.plan === "unlimited" ? undefined : accountUsage?.briefLimit ?? 20}
              />
            )}

            {sampleCampaign && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-goldline bg-goldsoft/60 px-4 py-2.5 text-sm">
                <span className="text-inkmuted">Sample workspace is loaded — fictional leads with full briefs.</span>
                <Button variant="ghost" size="sm" disabled={busy === "sample"} onClick={() => void toggleSample("remove")}>
                  {busy === "sample" ? "Removing…" : "Remove sample workspace"}
                </Button>
              </div>
            )}

            {/* KPI strip — clickable drill-down cards */}
            <KpiStrip
              stats={stats}
              fallback={{ prospects: rows.length, researched, contacted: contactedFallback, hot }}
              navigate={navigate}
            />

            {/* Conversion funnel + campaign performance table (container-responsive, zero clipping) */}
            <div className="ws-dash-band">
              <FunnelCard stats={stats} />
              <CampaignTable campaigns={activeCampaigns} navigate={navigate} />
            </div>

            <div className="ws-home-grid">
              <div className="min-w-0 space-y-5">
                <TodayCalls navigate={navigate} prospects={rows} />
                <ResearchStrip campaigns={activeCampaigns} researching={researching} navigate={navigate} />
                <SignalsCard signals={signals} navigate={navigate} />
              </div>

              <aside className="min-w-0 space-y-4" aria-label="Activity, campaigns and tools">
                {stats && <WeeklyActivity days={stats.weekly} />}

                <CampaignHealth campaigns={activeCampaigns} navigate={navigate} />

                <section className="ws-card p-2.5">
                  <h2 className="ws-section-title px-2 pt-1.5 pb-1">Intelligence tools</h2>
                  <nav aria-label="Intelligence and tools" className="mt-1 space-y-0.5">
                    <RailLink navigate={navigate} target="#/app/command" icon={<BrainCircuit className="h-4 w-4" />} label="Command Center" hint="Next best action" />
                    <RailLink navigate={navigate} target="#/app/insights" icon={<TrendingUp className="h-4 w-4" />} label="Insights" hint="Pipeline & usage" />
                    <RailLink navigate={navigate} target="#/app/playbooks" icon={<NotebookPen className="h-4 w-4" />} label="Playbooks" hint="GTM plays" />
                    <RailLink navigate={navigate} target="#/app/crm" icon={<BarChart3 className="h-4 w-4" />} label="CRM & Analytics" hint="Sync & funnel" />
                    <RailLink navigate={navigate} target="#/app/memory" icon={<Brain className="h-4 w-4" />} label="Sales Memory" hint="What worked" />
                  </nav>
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* KPI strip — icon well, big tabular number, rate chip, drill-down    */
/* ------------------------------------------------------------------ */

function KpiStrip({
  stats,
  fallback,
  navigate,
}: {
  stats: StatsDto | null;
  fallback: { prospects: number; researched: number; contacted: number; hot: number };
  navigate: Navigate;
}) {
  const prospects = stats?.prospects ?? fallback.prospects;
  const researched = stats?.researched ?? fallback.researched;
  const contacted = stats?.contacted ?? fallback.contacted;
  const hot = stats?.hot ?? fallback.hot;
  const meetings = stats?.meetings ?? 0;
  const researchRate = rateOf(researched, prospects, 80, 40);
  const contactRate = rateOf(contacted, researched, 25, 10);

  return (
    <div className="ws-kpi-strip" role="list" aria-label="Workspace key metrics">
      <Kpi
        label="Prospects"
        value={prospects}
        sub="sourced in workspace"
        icon={<Users className="size-3.5" aria-hidden="true" />}
        onClick={() => navigate("#/app/prospects")}
      />
      <Kpi
        label="Researched"
        value={researched}
        sub="AI briefs generated"
        rate={researchRate}
        tone="cobalt"
        icon={<Sparkles className="size-3.5" aria-hidden="true" />}
        onClick={() => navigate("#/app/prospects")}
      />
      <Kpi
        label="Hot leads"
        value={hot}
        accent
        tone="heat"
        sub="score 85+ · call first"
        icon={<Flame className="size-3.5" aria-hidden="true" />}
        onClick={() => navigate("#/app/prospects")}
      />
      <Kpi
        label="Contacted"
        value={contacted}
        sub="of researched briefs"
        rate={contactRate}
        icon={<PhoneCall className="size-3.5" aria-hidden="true" />}
        onClick={() => navigate("#/app/crm")}
      />
      <Kpi
        label="Meetings"
        value={meetings}
        tone="pos"
        sub="booked from qualified"
        icon={<CalendarCheck className="size-3.5" aria-hidden="true" />}
        onClick={() => navigate("#/app/insights")}
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  accent,
  rate,
  tone,
  icon,
  onClick,
}: {
  label: string;
  value: number;
  sub: string;
  accent?: boolean;
  rate?: Rate;
  tone?: "cobalt" | "heat" | "pos";
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="listitem"
      onClick={onClick}
      className="ws-kpi focus-visible:outline-2 focus-visible:outline-ring"
      data-tone={tone}
    >
      <div className="ws-kpi-top">
        <span className="ws-kpi-label">{label}</span>
        <span className="ws-kpi-icon">{icon}</span>
      </div>
      <div className="ws-kpi-value-row">
        <span className="ws-kpi-value" data-accent={accent ? "true" : undefined}>
          {value.toLocaleString()}
        </span>
        {rate && <RateChip rate={rate} />}
      </div>
      <span className="ws-kpi-sub">{sub}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Conversion funnel — clean stepped cobalt→emerald bars               */
/* ------------------------------------------------------------------ */

function FunnelCard({ stats }: { stats: StatsDto | null }) {
  const funnel = stats?.funnel ?? [];
  const base = funnel[0]?.value || 0;

  return (
    <section className="ws-card flex flex-col" aria-labelledby="funnel-heading">
      <header className="ws-card-head">
        <div className="min-w-0">
          <h2 id="funnel-heading" className="inline-flex items-center gap-2 ws-section-title">
            <TrendingUp className="size-4 text-gold" aria-hidden="true" /> Conversion funnel
          </h2>
          <p className="mt-0.5 text-xs text-inkfaint">Sourcing to booked meetings.</p>
        </div>
      </header>
      <div className="ws-funnel-list flex-1 divide-y divide-line/60">
        {funnel.length === 0
          ? [0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="ws-funnel-row" aria-hidden="true">
                <div className="min-w-0">
                  <div className="h-3 w-20 rounded bg-ink/10" />
                  <div className="ws-funnel-barwrap mt-2"><div className="h-full w-1/3 rounded-full bg-ink/10" /></div>
                </div>
                <span className="ws-funnel-count text-inkghost">–</span>
              </div>
            ))
          : funnel.map((stage, i) => {
              const prev = i === 0 ? null : funnel[i - 1].value;
              const conv = i > 0 && prev !== null && prev > 0 ? Math.round((stage.value / prev) * 100) : null;
              const width = base > 0 ? (stage.value > 0 ? Math.max(Math.min((stage.value / base) * 100, 100), 3) : 0) : 0;
              return (
                <div key={stage.stage} className="ws-funnel-row">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="ws-funnel-stage">{stage.stage}</span>
                      {conv !== null && (
                        <span className="ws-conv-chip">
                          <CornerDownRight className="size-2.5" aria-hidden="true" />
                          {conv}%
                        </span>
                      )}
                    </div>
                    <div className="ws-funnel-barwrap mt-2" role="img" aria-label={`${stage.stage}: ${stage.value}`}>
                      <div className="ws-funnel-bar" data-depth={i} style={{ width: `${width}%` }} />
                    </div>
                  </div>
                  <span className="ws-funnel-count">{stage.value.toLocaleString()}</span>
                </div>
              );
            })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Campaign performance table — compact 6-column layout that never     */
/* clips headers on standard laptop viewports.                         */
/* ------------------------------------------------------------------ */

function CampaignTable({ campaigns, navigate }: { campaigns: CampaignSummaryDto[]; navigate: Navigate }) {
  if (campaigns.length === 0) {
    return (
      <section className="ws-card flex flex-col items-start justify-center gap-2.5 p-6" aria-labelledby="perf-heading">
        <h2 id="perf-heading" className="inline-flex items-center gap-2 ws-section-title">
          <BarChart3 className="size-4 text-gold" aria-hidden="true" /> Performance by campaign
        </h2>
        <p className="max-w-md text-sm text-inkmuted">
          No campaigns yet — research and contact rates fill in here as soon as you source your first prospects.
        </p>
        <Button size="sm" className="mt-1" onClick={() => navigate("#/app/new")}>
          <Plus className="h-3.5 w-3.5" /> Create your first campaign
        </Button>
      </section>
    );
  }
  const rows = [...campaigns].sort((a, b) => b.prospectCount - a.prospectCount).slice(0, 6);
  const total = rows.reduce(
    (acc, campaign) => ({
      prospects: acc.prospects + campaign.prospectCount,
      researched: acc.researched + campaign.researched,
      contacted: acc.contacted + campaign.contacted,
      hot: acc.hot + campaign.hot,
      scoreSum: acc.scoreSum + campaign.avgScore,
    }),
    { prospects: 0, researched: 0, contacted: 0, hot: 0, scoreSum: 0 },
  );
  const totalResearchRate = rateOf(total.researched, total.prospects, 80, 40);
  const totalContactRate = rateOf(total.contacted, total.researched, 25, 10);

  return (
    <section className="ws-card flex flex-col" aria-labelledby="perf-heading">
      <header className="ws-card-head">
        <div className="min-w-0">
          <h2 id="perf-heading" className="inline-flex items-center gap-2 ws-section-title">
            <BarChart3 className="size-4 text-gold" aria-hidden="true" /> Performance by campaign
          </h2>
          <p className="mt-0.5 text-xs text-inkfaint">Research &amp; outreach rates across your active campaigns.</p>
        </div>
        <Button variant="ghost" size="sm" className="h-8 gap-1 px-2.5 text-xs font-semibold text-gold2 hover:bg-goldsoft" onClick={() => navigate("#/app/campaigns")}>
          View all <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </header>
      <div className="ws-table-scroll flex-1">
        <table className="ws-table">
          <thead>
            <tr>
              <th scope="col">Campaign</th>
              <th scope="col">Leads</th>
              <th scope="col">Researched</th>
              <th scope="col">Contacted</th>
              <th scope="col">Hot</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((campaign) => {
              const researchRate = rateOf(campaign.researched, campaign.prospectCount, 80, 40);
              const contactRate = rateOf(campaign.contacted, campaign.researched, 25, 10);
              const pct = campaign.prospectCount > 0 ? Math.min(Math.round((campaign.researched / campaign.prospectCount) * 100), 100) : 0;
              return (
                <tr key={campaign.id}>
                  <td>
                    <button
                      type="button"
                      onClick={() => navigate(`#/app/campaigns/${campaign.id}`)}
                      className="ws-table-campaign focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      title={campaign.name}
                    >
                      <span className="line-clamp-1">{campaign.name}</span>
                      <span className="ws-table-sub">
                        <span className="ws-status-dot" data-status={campaign.status} aria-hidden="true" />
                        <span className="ws-table-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                        <span className="font-mono text-[10px]">{pct}%</span>
                      </span>
                    </button>
                  </td>
                  <td className="font-medium text-ink">{campaign.prospectCount}</td>
                  <td>
                    <span className="ws-cell-stack">
                      <span>{campaign.researched}</span>
                      <RateChip rate={researchRate} />
                    </span>
                  </td>
                  <td>
                    <span className="ws-cell-stack">
                      <span>{campaign.contacted}</span>
                      <RateChip rate={contactRate} />
                    </span>
                  </td>
                  <td className={campaign.hot > 0 ? "font-semibold text-[var(--heat)]" : "text-inkghost"}>
                    {campaign.hot > 0 ? (
                      <span className="inline-flex items-center justify-end gap-0.5">
                        <Flame className="size-3" aria-hidden="true" />
                        {campaign.hot}
                      </span>
                    ) : "0"}
                  </td>
                  <td className="font-medium text-ink">{Math.round(campaign.avgScore) || "—"}</td>
                </tr>
              );
            })}
            <tr className="is-total">
              <td>All campaigns ({rows.length})</td>
              <td>{total.prospects}</td>
              <td>
                <span className="ws-cell-stack">
                  <span>{total.researched}</span>
                  <RateChip rate={totalResearchRate} />
                </span>
              </td>
              <td>
                <span className="ws-cell-stack">
                  <span>{total.contacted}</span>
                  <RateChip rate={totalContactRate} />
                </span>
              </td>
              <td className={total.hot > 0 ? "text-[var(--heat)]" : undefined}>{total.hot}</td>
              <td>{rows.length ? Math.round(total.scoreSum / rows.length) : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* First-run welcome — three steps, sample workspace emphasized        */
/* ------------------------------------------------------------------ */

function WelcomeRail({
  navigate,
  busy,
  onAddSample,
  briefLimit,
}: {
  navigate: Navigate;
  busy: boolean;
  onAddSample: () => void;
  briefLimit?: number;
}) {
  return (
    <section className="ws-welcome mt-6" aria-labelledby="welcome-heading">
      <div className="flex items-start gap-3">
        <span className="grid size-9 flex-none place-items-center rounded-full border border-goldline bg-panel text-gold">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 id="welcome-heading" className="text-lg font-semibold tracking-tight text-ink">
            Get to your first brief
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-inkmuted">
            Meridian finds named decision-makers and researches each one for you — with sources you can check before
            you send anything. Three steps, about two minutes.
          </p>
        </div>
      </div>

      <div className="mt-2 divide-y divide-line">
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot bg-goldsoft text-gold2">1</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">See it working</p>
            <p className="mt-0.5 text-sm text-inkmuted">
              Load a sample workspace with fictional leads and full research briefs — no briefs charged.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={busy} onClick={onAddSample}>
                {busy ? "Adding sample…" : "Try the sample workspace"}
              </Button>
              <Button variant="outline" className="bg-panel" onClick={() => navigate("#/app/new")}>
                <Plus className="h-4 w-4" /> Create your first campaign
              </Button>
            </div>
          </div>
        </div>
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot" data-pending="true">2</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Describe your buyer</p>
            <p className="mt-0.5 text-sm text-inkmuted">
              Roles, industries, regions — the campaign wizard turns this into a sourcing plan.
            </p>
          </div>
        </div>
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot" data-pending="true">3</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Your first brief arrives</p>
            <p className="mt-0.5 text-sm text-inkmuted">
              Research runs in the background; the call list fills with ranked, evidence-backed leads.
              {briefLimit !== undefined ? ` Your trial includes ${briefLimit} briefs.` : ""}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Research strip — live + queued research across campaigns            */
/* ------------------------------------------------------------------ */

function ResearchStrip({
  campaigns,
  researching,
  navigate,
}: {
  campaigns: CampaignSummaryDto[];
  researching: number;
  navigate: Navigate;
}) {
  const withGap = campaigns.filter((campaign) => campaign.researched < campaign.prospectCount).slice(0, 4);
  if (researching === 0 && withGap.length === 0) return null;
  return (
    <section className="ws-card" aria-labelledby="research-strip-heading">
      <header className="ws-card-head">
        <h2 id="research-strip-heading" className="inline-flex items-center gap-2 ws-section-title">
          <Sparkles className="size-4 text-gold" aria-hidden="true" /> Research
        </h2>
        <Button variant="ghost" size="sm" className="min-h-9" onClick={() => navigate("#/app/campaigns")}>
          View campaigns
        </Button>
      </header>
      {researching > 0 && (
        <div className="ws-research-item border-t border-line first:border-t-0">
          <Spinner className="size-4 flex-none text-gold" />
          <span className="min-w-0 flex-1 font-medium text-ink">
            {researching} brief{researching === 1 ? "" : "s"} being researched now
          </span>
        </div>
      )}
      {withGap.map((campaign) => {
        const pct = campaign.prospectCount > 0 ? Math.round((campaign.researched / campaign.prospectCount) * 100) : 0;
        return (
          <button
            key={campaign.id}
            type="button"
            onClick={() => navigate(`#/app/campaigns/${campaign.id}`)}
            className="ws-research-item w-full border-t border-line text-left hover:bg-bg2 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <span className="ws-mini-progress" aria-hidden="true"><span style={{ width: `${Math.max(pct, 4)}%` }} /></span>
            <span className="min-w-0 flex-1 truncate text-inkmuted">
              <span className="font-medium text-ink">{campaign.name}</span> · {campaign.researched} of {campaign.prospectCount} researched
            </span>
            <ChevronRight className="size-4 flex-none text-inkfaint" aria-hidden="true" />
          </button>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* New signals — latest buying signals across open campaigns           */
/* ------------------------------------------------------------------ */

function SignalsCard({ signals, navigate }: { signals: SignalDto[] | null; navigate: Navigate }) {
  if (signals !== null && signals.length === 0) return null;
  return (
    <section className="ws-card" aria-labelledby="signals-heading">
      <header className="ws-card-head">
        <h2 id="signals-heading" className="inline-flex items-center gap-2 ws-section-title">
          <Flame className="size-4 text-gold" aria-hidden="true" /> New signals
        </h2>
        <Button variant="ghost" size="sm" className="min-h-9" onClick={() => navigate("#/app/prospects")}>
          View prospects
        </Button>
      </header>
      {signals === null ? (
        <p role="status" className="px-4 py-4 text-sm text-inkmuted">Loading signals…</p>
      ) : (
        <ul className="divide-y divide-line">
          {signals.map((signal) => {
            const url = safePublicUrl(signal.sourceUrl);
            return (
              <li key={signal.id}>
                <button
                  type="button"
                  onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(signal.prospectId)}&from=today`)}
                  className="ws-row focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="ws-signal-type" data-severity={signal.severity === "high" ? "high" : undefined}>
                    {signal.type || "signal"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="ws-row-title">{signal.headline}</span>
                    <span className="ws-row-meta">
                      {[signal.prospect.name, signal.prospect.company].filter(Boolean).join(" · ") || "Prospect"}
                    </span>
                    {url && <span className="ws-row-signal">{hostOf(url)}</span>}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-inkmuted" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Campaign list — compact rows for the right rail                     */
/* ------------------------------------------------------------------ */

function CampaignHealth({ campaigns, navigate }: { campaigns: CampaignSummaryDto[]; navigate: Navigate }) {
  if (campaigns.length === 0) return null;
  return (
    <section className="ws-card" aria-labelledby="campaigns-home-heading">
      <header className="ws-card-head">
        <h2 id="campaigns-home-heading" className="inline-flex items-center gap-2 ws-section-title">
          <Target className="size-4 text-gold" aria-hidden="true" /> Campaigns
        </h2>
        <Button variant="ghost" size="sm" className="min-h-9" onClick={() => navigate("#/app/campaigns")}>
          View all
        </Button>
      </header>
      <ul className="divide-y divide-line">
        {campaigns.slice(0, 5).map((campaign) => (
          <li key={campaign.id}>
            <button
              type="button"
              onClick={() => navigate(`#/app/campaigns/${campaign.id}`)}
              className="ws-rail-row focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold text-ink">{campaign.name}</span>
                <span className="block truncate text-[11px] text-inkfaint">
                  {campaign.researched} of {campaign.prospectCount} researched
                  {campaign.hot > 0 ? ` · ${campaign.hot} hot` : ""}
                </span>
              </span>
              {campaign.hot > 0 && <Flame className="size-3.5 flex-none text-[var(--heat)]" aria-hidden="true" />}
              <ChevronRight className="size-3.5 flex-none text-inkfaint" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RailLink({
  navigate,
  target,
  icon,
  label,
  hint,
}: {
  navigate: Navigate;
  target: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={() => navigate(target)}
      className="ws-rail-link group focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="grid size-7 flex-none place-items-center rounded-lg border border-line bg-bgbg text-inkmuted transition-colors group-hover:border-goldline group-hover:bg-goldsoft group-hover:text-gold">
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate">{label}</span>
        <span className="block truncate text-[10.5px] font-normal text-inkfaint">{hint}</span>
      </span>
      <ChevronRight className="size-3.5 flex-none text-inkghost transition-transform group-hover:translate-x-0.5 group-hover:text-inkmuted" aria-hidden="true" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Insights — moved stat cards, plan usage and pipeline charts         */
/* ------------------------------------------------------------------ */

export function InsightsView({ navigate }: { navigate: (hash: string) => void }) {
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [plan, setPlan] = useState<PlanDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .getStats()
      .then((result) => {
        if (!alive) return;
        setStats(result.stats);
        setPlan(result.plan);
      })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [retry]);

  return (
    <div className="desk-page">
      <header className="desk-page-header">
        <div>
          <p className="mono-label">Insights</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Pipeline and usage</h1>
          <p className="mt-1 text-sm text-inkmuted">Your funnel, priority spread, weekly activity and brief usage.</p>
        </div>
        <Button variant="outline" className="h-9 rounded-lg border-line2 bg-panel text-xs font-semibold" onClick={() => navigate("#/app")}>
          Back to Home
        </Button>
      </header>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="text-gold" />
        </div>
      ) : failed || !stats ? (
        <div className="mt-8">
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="Insights could not load"
            description="Check your connection and try again."
            action={<Button onClick={() => { setLoading(true); setFailed(false); setRetry((n) => n + 1); }}>Try again</Button>}
          />
        </div>
      ) : stats.researched === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="Insights unlock after your first researched lead"
            description="Research your first lead and this page fills in — pipeline funnel, priority score spread, weekly activity and brief usage."
            action={<Button onClick={() => navigate("#/app/prospects")}>Research a lead</Button>}
          />
          <GhostPreview variant="chart" />
        </div>
      ) : (
        <>
          <WorkspaceMetrics stats={stats} campaignLimit={plan?.campaigns} />

          {plan && (
            <div className="glass mt-6 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="font-medium capitalize tracking-tight">{plan.name} plan usage</p>
                <Button variant="ghost" size="sm" className="text-inkmuted" onClick={() => navigate("#/pricing")}>
                  View plans <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <UsageBar
                  label="Briefs"
                  used={stats.briefsUsedThisMonth}
                  limit={stats.briefsLimit >= 999 ? 999 : stats.briefsLimit}
                  countLabel="briefs this month"
                />
                <UsageBar label="Active campaigns" used={stats.campaigns} limit={plan.campaigns >= 999 ? 999 : plan.campaigns} />
                <UsageBar label="Avg priority score" used={stats.avgScore} limit={100} />
              </div>
            </div>
          )}

          <PipelineAnalytics stats={stats} />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline analytics (funnel, score distribution, weekly cadence)     */
/* ------------------------------------------------------------------ */

function PipelineAnalytics({ stats }: { stats: StatsDto }) {
  const total = stats.funnel[0]?.value || 0;
  const funnel = stats.funnel;

  return (
    <div className="pipeline-overview mt-6 grid gap-3 lg:grid-cols-3">
      <div className="glass rounded-2xl p-5 lg:col-span-1">
        <div className="flex items-center justify-between">
          <p className="mono-label text-[9px]">PIPELINE FUNNEL</p>
          <TrendingUp className="h-3.5 w-3.5 text-inkfaint" />
        </div>
        <div className="mt-4 space-y-3">
          {funnel.map((f, i) => {
            const prev = i === 0 ? null : funnel[i - 1].value;
            const conv = prev && prev > 0 ? Math.round((f.value / prev) * 100) : 100;
            const width = total > 0 ? Math.min((f.value / total) * 100, 100) : 0;
            return (
              <div key={f.stage}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-inkmuted">{f.stage}</span>
                  <span className="font-mono tabular-nums text-inkfaint">
                    {f.value}
                    {i > 0 && prev !== null && prev > 0 ? <span className="ml-1.5 text-gold">{conv}%</span> : ""}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className={cn("h-full rounded-full transition-all", i === funnel.length - 1 ? "bg-gold" : "bg-gold/50")}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="glass rounded-2xl p-5 lg:col-span-1">
        <p className="mono-label text-[9px]">PRIORITY SCORE SPREAD</p>
        <div className="mt-4 flex h-[120px] items-stretch gap-2.5">
          {stats.scoreDistribution.map((d) => {
            const max = Math.max(...stats.scoreDistribution.map((x) => x.count), 1);
            const pct = (d.count / max) * 100;
            const isHot = d.bucket === "85-100";
            return (
              <div key={d.bucket} className="flex flex-1 flex-col items-center gap-1.5" title={`${d.label}: ${d.count}`}>
                <span className={cn("font-mono text-[10px] tabular-nums", isHot && d.count > 0 ? "text-[var(--heat)]" : "text-inkfaint")}>{d.count || ""}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={cn("w-full rounded-t-md transition-all", isHot ? "bg-[var(--heat)]/80" : "bg-ink/15")}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-inkfaint">{d.bucket}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-inkfaint">85+ = call today. 75-84 = call this week.</p>
      </div>

      <WeeklyActivity days={stats.weekly} />
    </div>
  );
}
