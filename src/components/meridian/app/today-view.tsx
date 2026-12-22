"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bookmark, ChevronRight, ListChecks, Plus, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ScoreChip, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { TodayCalls } from "./today-calls";
import { api, type CampaignSummaryDto, type PlanDto, type ProspectDto, type StatsDto, type UserDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type CallRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "score" | "status" | "briefPending" | "watchedAt" | "outcome" | "recentSignal"
> & { campaign: { id: string; name: string }; canEdit: boolean };

type BriefsUsage = { briefsUsed: number; briefLimit: number; plan: string; active?: boolean } | null;

function briefsText(usage: { briefsUsed: number; briefLimit: number; plan: string } | null): string | null {
  if (!usage) return null;
  if (usage.plan === "unlimited") return "Unlimited briefs this month";
  return `${usage.briefsUsed} of ${usage.briefLimit} briefs this month`;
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
/* Today — the home route: ranked call list + two actions + brief meter */
/* ------------------------------------------------------------------ */

export function TodayView({
  user,
  navigate,
  accountUsage,
  onUsageChanged,
}: {
  user: UserDto;
  navigate: (hash: string) => void;
  accountUsage: BriefsUsage;
  onUsageChanged?: () => void;
}) {
  const [campaigns, setCampaigns] = useState<CampaignSummaryDto[] | null>(null);
  const [rows, setRows] = useState<CallRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState<"sample" | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [campaignResult, prospectResult] = await Promise.all([
      api.listCampaigns().catch(() => ({ campaigns: [] as CampaignSummaryDto[] })),
      fetch("/api/prospects/workspace?filter=all&page=1", { cache: "no-store" })
        .then(async (response) => (response.ok ? response.json() : { prospects: [], total: 0 }))
        .catch(() => ({ prospects: [], total: 0 })),
    ]);
    setCampaigns(campaignResult.campaigns);
    setRows(prospectResult.prospects ?? []);
    setTotal(prospectResult.total ?? 0);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
  const firstResearched = rows?.find((row) => ["researched", "contacted", "qualified"].includes(row.status));
  const meter = briefsText(accountUsage);
  const remaining =
    accountUsage && accountUsage.plan !== "unlimited"
      ? Math.max(0, accountUsage.briefLimit - accountUsage.briefsUsed)
      : null;

  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <header className="workspace-enter flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <p className="text-xs font-medium text-inkfaint">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
          </p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-3xl">
            {greeting}, {firstName}.
          </h1>
          {meter && (
            <p className="mt-1.5 text-sm text-inkmuted">
              {meter}{remaining !== null ? ` · ${remaining} remaining` : ""}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="hx-glow h-10" onClick={() => navigate("#/app/new")}>
            <Plus className="h-4 w-4" /> New campaign
          </Button>
          <Button variant="outline" className="h-10 bg-panel" onClick={() => navigate("#/app/prospects")}>
            <ListChecks className="h-4 w-4" /> Work the call list
          </Button>
        </div>
      </header>

      {notice && (
        <p role="status" className="mt-4 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-inkmuted">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="text-gold" />
        </div>
      ) : !hasRealCampaign && !sampleCampaign && rows.length === 0 ? (
        <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-goldline bg-goldsoft/60 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid size-9 flex-none place-items-center rounded-full border border-goldline bg-panel text-gold">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-ink">Get to your first brief</h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-inkmuted">
                Describe what you sell and who buys it. Meridian creates a campaign, sources prospects and
                researches your first brief — your trial includes {accountUsage?.plan === "unlimited" ? "unlimited" : accountUsage?.briefLimit ?? 20} briefs.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => navigate("#/app/new")}>
                  <Plus className="h-4 w-4" /> Create your first campaign
                </Button>
                <Button variant="outline" className="bg-panel" disabled={busy === "sample"} onClick={() => void toggleSample("add")}>
                  {busy === "sample" ? "Adding sample…" : "Try a sample workspace"}
                </Button>
              </div>
              <GhostPreview variant="brief" />
            </div>
          </div>
        </section>
      ) : (
        <>
          {sampleCampaign && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-2.5 text-sm">
              <span className="text-inkmuted">
                Sample workspace is loaded — fictional leads with full briefs.
              </span>
              <Button variant="ghost" size="sm" disabled={busy === "sample"} onClick={() => void toggleSample("remove")}>
                {busy === "sample" ? "Removing…" : "Remove sample workspace"}
              </Button>
            </div>
          )}

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_336px]">
            <div className="min-w-0 space-y-5">
              {firstResearched && (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-goldline bg-goldsoft/70 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-8 flex-none place-items-center rounded-full border border-goldline bg-panel text-gold" aria-hidden="true">
                      <Sparkles className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tracking-tight text-ink">
                        {firstResearched.name}&apos;s brief is ready
                      </p>
                      <p className="truncate text-xs text-inkmuted">
                        {[firstResearched.title, firstResearched.company].filter(Boolean).join(" · ") || firstResearched.campaign.name}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" className="h-8" onClick={() => navigate(`#/app/prospects?open=${firstResearched.id}`)}>
                    Open brief <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </section>
              )}

              <section aria-labelledby="today-call-list">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 id="today-call-list" className="text-base font-semibold tracking-tight text-ink">Today&apos;s call list</h2>
                    <p className="mt-0.5 text-sm text-inkmuted">
                      Ranked by fit and buying signals — {total} {total === 1 ? "person" : "people"} ready to work.
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" className="-mr-2 text-inkmuted" onClick={() => navigate("#/app/prospects")}>
                    All prospects <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {rows.length === 0 ? (
                  <div className="mt-3">
                    <EmptyState
                      icon={<ListChecks className="h-5 w-5" />}
                      title="No one on the call list yet"
                      description="Add prospects to a campaign — import a list or let Meridian source them — and the best calls to make today will show up here."
                      action={<Button onClick={() => navigate("#/app/new")}><Plus className="h-4 w-4" /> Add prospects</Button>}
                    />
                    <GhostPreview variant="brief" />
                  </div>
                ) : (
                  <ol className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
                    {rows.slice(0, 6).map((row, index) => {
                      const briefReady = ["researched", "contacted", "qualified"].includes(row.status);
                      const statusLabel = row.briefPending ? "Brief pending" : briefReady ? "Brief ready" : "Needs research";
                      return (
                        <li key={row.id}>
                          <button
                            type="button"
                            onClick={() => navigate(`#/app/prospects?open=${row.id}`)}
                            className="group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-bg2/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-4"
                          >
                            <span className="w-5 flex-none font-mono text-xs tabular-nums text-inkfaint">{String(index + 1).padStart(2, "0")}</span>
                            <span className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-sm font-semibold tracking-tight text-ink">{row.name}</span>
                                {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-inkmuted">
                                {[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}
                              </span>
                              <span className="mt-0.5 block truncate text-[11px] text-inkfaint">
                                {row.campaign.name}
                                <span className="sm:hidden"> · {statusLabel}</span>
                              </span>
                            </span>
                            <span className="hidden flex-none sm:block">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                  row.briefPending || !briefReady ? "border-line bg-bg2 text-inkmuted" : "border-goldline bg-goldsoft text-gold2",
                                )}
                              >
                                {statusLabel}
                              </span>
                            </span>
                            <ScoreChip score={row.score} />
                            <ChevronRight className="size-4 flex-none text-inkfaint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Today at a glance">
              <TodayCalls navigate={navigate} canEdit={user.accountRole === "ADMIN"} />
              {accountUsage && (
                <section className="rounded-2xl border border-line bg-panel p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold tracking-tight text-ink">This month</h2>
                    <button
                      type="button"
                      onClick={() => navigate("#/pricing")}
                      className="rounded text-xs text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      View plans
                    </button>
                  </div>
                  {accountUsage.plan === "unlimited" ? (
                    <p className="mt-2 text-sm text-inkmuted">Unlimited briefs on your plan.</p>
                  ) : (
                    <div className="mt-3">
                      <UsageBar
                        label="Briefs"
                        used={accountUsage.briefsUsed}
                        limit={accountUsage.briefLimit}
                        countLabel="briefs this month"
                      />
                      {remaining !== null && <p className="mt-2 text-xs text-inkfaint">{remaining} remaining this month</p>}
                    </div>
                  )}
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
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
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">Insights</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Pipeline and usage</h1>
          <p className="mt-1 text-sm text-inkmuted">Your funnel, priority spread, weekly activity and brief usage.</p>
        </div>
        <Button variant="outline" className="bg-panel" onClick={() => navigate("#/app/today")}>
          Back to Today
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
                <span className={cn("font-mono text-[10px] tabular-nums", isHot && d.count > 0 ? "text-gold" : "text-inkfaint")}>{d.count || ""}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={cn("w-full rounded-t-md transition-all", isHot ? "bg-gold/80" : "bg-ink/15")}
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
