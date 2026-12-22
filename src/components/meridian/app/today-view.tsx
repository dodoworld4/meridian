"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, ChevronRight, ListChecks, Plus, Sparkles, TrendingUp } from "lucide-react";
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
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-8">
      <header className="workspace-enter rounded-3xl border border-line bg-panel p-6 shadow-sm sm:p-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gold">Today</p>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {greeting}, {firstName}.
            </h1>
            <p className="mt-1.5 text-sm text-inkmuted">
              {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
              {meter ? ` · ${meter}` : ""}
              {remaining !== null ? ` · ${remaining} remaining` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="hx-glow" onClick={() => navigate("#/app/new")}>
              <Plus className="h-4 w-4" /> New campaign
            </Button>
            <Button variant="outline" className="bg-panel" onClick={() => navigate("#/app/prospects")}>
              <ListChecks className="h-4 w-4" /> Work the call list
            </Button>
          </div>
        </div>
        {accountUsage && accountUsage.plan !== "unlimited" && (
          <div className="mt-4 max-w-sm">
            <UsageBar
              label="Briefs"
              used={accountUsage.briefsUsed}
              limit={accountUsage.briefLimit}
              countLabel="briefs this month"
            />
          </div>
        )}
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
        <section className="mt-6 rounded-3xl border border-goldline bg-goldsoft p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-panel text-gold">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-ink">Get to your first brief</h2>
              <p className="mt-1 max-w-xl text-sm text-inkmuted">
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
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-sm">
              <span className="text-inkmuted">
                Sample workspace is loaded — fictional leads with full briefs.
              </span>
              <Button variant="ghost" size="sm" disabled={busy === "sample"} onClick={() => void toggleSample("remove")}>
                {busy === "sample" ? "Removing…" : "Remove sample workspace"}
              </Button>
            </div>
          )}

          {firstResearched && (
            <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-goldline bg-panel p-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-widest text-gold">Start here</p>
                <p className="mt-1 font-medium tracking-tight text-ink">
                  {firstResearched.name}&apos;s brief is ready
                </p>
                <p className="mt-0.5 text-sm text-inkmuted">
                  {[firstResearched.title, firstResearched.company].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button onClick={() => navigate(`#/app/prospects?open=${firstResearched.id}`)}>
                Open brief <ArrowUpRight className="h-4 w-4" />
              </Button>
            </section>
          )}

          <TodayCalls navigate={navigate} canEdit={user.accountRole === "ADMIN"} />

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-ink">Today&apos;s call list</h2>
                <p className="mt-0.5 text-sm text-inkmuted">
                  Ranked by fit and buying signals — {total} {total === 1 ? "person" : "people"} ready to work.
                </p>
              </div>
              <Button variant="ghost" size="sm" className="text-inkmuted" onClick={() => navigate("#/app/prospects")}>
                All prospects <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            {rows.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<ListChecks className="h-5 w-5" />}
                  title="No one on the call list yet"
                  description="Add prospects to a campaign — import a list or let Meridian source them — and the best calls to make today will show up here."
                  action={<Button onClick={() => navigate("#/app/new")}><Plus className="h-4 w-4" /> Add prospects</Button>}
                />
                <GhostPreview variant="brief" />
              </div>
            ) : (
              <ol className="mt-4 space-y-2">
                {rows.slice(0, 6).map((row, index) => {
                  const briefReady = ["researched", "contacted", "qualified"].includes(row.status);
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`#/app/prospects?open=${row.id}`)}
                        className="glass hx-lift flex w-full items-center gap-4 rounded-2xl p-4 text-left transition-colors hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span className="w-5 flex-none text-center font-mono text-xs text-inkfaint">{index + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium tracking-tight text-ink">{row.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-inkmuted">
                            {[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-inkfaint">{row.campaign.name}</span>
                        </span>
                        <span className="flex flex-none items-center gap-2">
                          <span className={cn("hidden text-xs sm:inline", briefReady ? "text-gold" : "text-inkfaint")}>
                            {row.briefPending ? "Brief pending" : briefReady ? "Brief ready" : "Needs research"}
                          </span>
                          <ScoreChip score={row.score} />
                          <ChevronRight className="h-4 w-4 text-inkfaint" aria-hidden />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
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
