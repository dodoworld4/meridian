"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bookmark, ChevronRight, ListChecks, Plus, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { TodayCalls } from "./today-calls";
import ProspectDrawer from "./prospect-drawer";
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
  const [sheetProspect, setSheetProspect] = useState<ProspectDto | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);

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

  async function openBrief(id: string) {
    setNotice("");
    try {
      const { prospect } = await api.getProspect(id);
      setSheetProspect(prospect);
    } catch {
      setNotice("Could not open that brief. Try again.");
    }
  }

  async function updateSheet(patch: Parameters<typeof api.updateProspect>[1]) {
    if (!sheetProspect) return;
    const { prospect } = await api.updateProspect(sheetProspect.id, patch);
    setSheetProspect(prospect);
    await load();
  }

  async function researchSheet() {
    if (!sheetProspect || sheetBusy) return;
    setSheetBusy(true);
    try {
      await api.researchProspect(sheetProspect.id);
      setSheetProspect(null);
      await load();
      onUsageChanged?.();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not start research.");
    } finally {
      setSheetBusy(false);
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (user.name || user.email).split(" ")[0];
  const loading = campaigns === null || rows === null;
  const sampleCampaign = campaigns?.find((campaign) => campaign.isSample);
  const hasRealCampaign = Boolean(campaigns?.some((campaign) => !campaign.isSample));
  const firstResearched = rows?.find((row) => ["researched", "contacted", "qualified"].includes(row.status));
  const readyCount = rows?.filter((row) => ["researched", "contacted", "qualified"].includes(row.status)).length ?? 0;
  const meter = briefsText(accountUsage);
  const unlimited = accountUsage?.plan === "unlimited";
  const remaining =
    accountUsage && !unlimited
      ? Math.max(0, accountUsage.briefLimit - accountUsage.briefsUsed)
      : null;

  const stats = [
    { label: "On the call list", value: total, note: "ranked by fit & signal" },
    { label: "Briefs ready", value: readyCount, note: "source-linked research" },
    {
      label: "Briefs this month",
      value: unlimited ? "∞" : remaining ?? "—",
      note: unlimited ? "unlimited on your plan" : `${accountUsage?.briefsUsed ?? 0} used of ${accountUsage?.briefLimit ?? 20}`,
    },
    {
      label: "Campaigns",
      value: campaigns?.length ?? 0,
      note: campaigns?.length === 1 ? "active buyer thesis" : "active buyer theses",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 pb-20 pt-7 sm:px-8 sm:pt-9">
      <header className="workspace-enter flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="desk-eyebrow">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h1 className="desk-title mt-2.5">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-inkmuted">
            {firstResearched ? (
              <>
                The strongest call today is{" "}
                <span className="font-semibold text-ink">{firstResearched.name}</span>
                {firstResearched.company ? ` at ${firstResearched.company}` : ""}. Open the brief, then pick up the phone.
              </>
            ) : loading ? (
              "Loading today's desk…"
            ) : (
              "Your researched call list collects here, ranked by fit and buying signals."
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-btn desk-btn-primary h-10 px-4" onClick={() => navigate("#/app/new")}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New campaign
          </button>
          <button type="button" className="desk-btn h-10 px-4" onClick={() => navigate("#/app/prospects")}>
            <ListChecks className="h-4 w-4" aria-hidden="true" /> Work the call list
          </button>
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
        <section className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="desk-panel p-6 sm:p-8">
            <span className="grid size-10 place-items-center rounded-full border border-goldline bg-goldsoft text-gold" aria-hidden="true">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="mt-4 font-serif text-[30px] leading-none tracking-[-0.01em] text-ink">Your first brief is one campaign away</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-inkmuted">
              Describe what you sell and who buys it. Meridian creates a campaign, sources prospects and researches your
              first brief — your trial includes {unlimited ? "unlimited" : accountUsage?.briefLimit ?? 20} briefs.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button className="h-9" onClick={() => navigate("#/app/new")}>
                <Plus className="h-4 w-4" /> Create your first campaign
              </Button>
              <Button variant="outline" className="h-9 bg-panel" disabled={busy === "sample"} onClick={() => void toggleSample("add")}>
                {busy === "sample" ? "Adding sample…" : "Try a sample workspace"}
              </Button>
            </div>
            <GhostPreview variant="brief" />
          </div>
          <aside className="desk-panel p-5">
            <p className="mono-label">How the desk works</p>
            <ol className="mt-4 space-y-4">
              {[
                ["Define the buyer", "A campaign holds your ICP, lead list and targeting."],
                ["Meridian researches", "Each lead becomes a source-linked brief: why them, why now."],
                ["You make the call", "Open the brief in place, copy the opener, move the stage."],
              ].map(([title, body], index) => (
                <li key={title} className="flex gap-3">
                  <span className="font-mono text-[10px] text-gold">{String(index + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block text-[13px] font-semibold text-ink">{title}</span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-inkmuted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </section>
      ) : (
        <>
          {sampleCampaign && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-2.5 text-sm">
              <span className="text-inkmuted">Sample workspace is loaded — fictional leads with full briefs.</span>
              <Button variant="ghost" size="sm" disabled={busy === "sample"} onClick={() => void toggleSample("remove")}>
                {busy === "sample" ? "Removing…" : "Remove sample workspace"}
              </Button>
            </div>
          )}

          <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-panel px-4 py-4">
                <p className="mono-label">{stat.label}</p>
                <p className="mt-2.5 font-serif text-[30px] leading-none tabular-nums text-ink">{stat.value}</p>
                <p className="mt-1.5 text-[11px] text-inkfaint">{stat.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-5">
              {firstResearched && (
                <button
                  type="button"
                  onClick={() => void openBrief(firstResearched.id)}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-goldline bg-goldsoft/70 px-4 py-3 text-left transition-colors hover:bg-goldsoft focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 flex-none place-items-center rounded-full border border-goldline bg-panel text-gold" aria-hidden="true">
                      <Sparkles className="size-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold tracking-tight text-ink">
                        {firstResearched.name}&apos;s brief is ready
                      </span>
                      <span className="block truncate text-[12px] text-inkmuted">
                        {[firstResearched.title, firstResearched.company].filter(Boolean).join(" · ") || firstResearched.campaign.name}
                      </span>
                    </span>
                  </span>
                  <span className="inline-flex flex-none items-center gap-1 text-[12px] font-semibold text-gold2">
                    Open brief <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              )}

              <section aria-labelledby="today-call-list">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 id="today-call-list" className="font-serif text-[25px] leading-none tracking-[-0.01em] text-ink">
                      Today&apos;s call list
                    </h2>
                    <p className="mt-2 text-[12.5px] text-inkmuted">
                      {total} {total === 1 ? "person" : "people"} ready to work — open any brief right here.
                    </p>
                  </div>
                  <button type="button" className="desk-btn h-8" onClick={() => navigate("#/app/prospects")}>
                    All prospects <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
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
                  <ol className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
                    {rows.slice(0, 6).map((row, index) => {
                      const briefReady = ["researched", "contacted", "qualified"].includes(row.status);
                      const statusLabel = row.briefPending ? "Brief pending" : briefReady ? "Brief ready" : "Needs research";
                      return (
                        <li key={row.id}>
                          <button
                            type="button"
                            onClick={() => void openBrief(row.id)}
                            className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-bg2/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,200px)_auto_auto] sm:gap-4"
                          >
                            <span className="self-start pt-1 font-mono text-[10px] tabular-nums text-inkfaint">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-[14px] font-semibold tracking-tight text-ink">{row.name}</span>
                                {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
                              </span>
                              <span className="mt-0.5 block truncate text-[12px] text-inkmuted">
                                {[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}
                              </span>
                              <span className="mt-1 flex items-center gap-1.5 text-[10.5px] text-inkfaint sm:hidden">
                                <span className="truncate">{row.campaign.name}</span>
                                <span aria-hidden="true">·</span>
                                <span className={cn("shrink-0", row.briefPending || !briefReady ? undefined : "text-gold2")}>{statusLabel}</span>
                              </span>
                            </span>
                            <span className="hidden min-w-0 md:block">
                              <span className="block truncate text-[11.5px] text-inkmuted">
                                {row.recentSignal?.headline || row.campaign.name}
                              </span>
                              <span className="mt-0.5 block truncate font-mono text-[9px] uppercase tracking-[0.1em] text-inkfaint">
                                {row.recentSignal ? `Signal · ${row.recentSignal.kind}` : statusLabel}
                              </span>
                            </span>
                            <span className="hidden w-11 flex-none flex-col items-end gap-1.5 sm:flex" title={`Fit score ${row.score} of 100`}>
                              <span className={cn("font-serif text-[22px] leading-none tabular-nums", row.score >= 85 ? "text-gold" : row.score > 0 ? "text-ink" : "text-inkfaint")}>
                                {row.score > 0 ? row.score : "—"}
                              </span>
                              <span className="fit-track block" aria-hidden="true">
                                <span
                                  className="fit-fill block h-full"
                                  data-tier={row.score > 0 && row.score < 65 ? "cold" : undefined}
                                  style={{ width: `${row.score > 0 ? Math.max(4, Math.min(100, row.score)) : 0}%` }}
                                />
                              </span>
                            </span>
                            <ChevronRight className="size-4 flex-none text-inkfaint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                    {total > rows.slice(0, 6).length && (
                      <li>
                        <button
                          type="button"
                          onClick={() => navigate("#/app/prospects")}
                          className="flex w-full items-center justify-between px-4 py-3 text-[12px] font-medium text-inkmuted transition-colors hover:bg-bg2/50 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                        >
                          View all {total} prospects <ChevronRight className="size-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    )}
                  </ol>
                )}
              </section>
            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Today at a glance">
              <TodayCalls navigate={navigate} canEdit={user.accountRole === "ADMIN"} />
              {accountUsage && (
                <section className="desk-panel p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-semibold tracking-tight text-ink">This month</h2>
                    <button
                      type="button"
                      onClick={() => navigate("#/pricing")}
                      className="rounded text-[11.5px] font-medium text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      View plans
                    </button>
                  </div>
                  {unlimited ? (
                    <p className="mt-2 text-[12.5px] text-inkmuted">Unlimited briefs on your plan.</p>
                  ) : (
                    <div className="mt-3">
                      <UsageBar
                        label="Briefs"
                        used={accountUsage.briefsUsed}
                        limit={accountUsage.briefLimit}
                        countLabel="briefs this month"
                      />
                      {remaining !== null && <p className="mt-2 text-[11px] text-inkfaint">{remaining} remaining this month</p>}
                    </div>
                  )}
                  {meter && <p className="mt-3 border-t border-line pt-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">{meter}</p>}
                </section>
              )}
            </aside>
          </div>
        </>
      )}

      <ProspectDrawer
        prospect={sheetProspect}
        onClose={() => setSheetProspect(null)}
        researching={sheetBusy}
        trackingDisabled={sheetBusy}
        onUpdate={updateSheet}
        onWatch={(watched) => { void updateSheet({ watched }).catch(() => setNotice("Could not update watchlist.")); }}
        onResearch={() => void researchSheet()}
        onOutreachChanged={() => { if (sheetProspect) void openBrief(sheetProspect.id); }}
      />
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
    <div className="mx-auto max-w-[1320px] px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="desk-eyebrow">Insights</p>
          <h1 className="desk-title mt-2">Pipeline and usage</h1>
          <p className="mt-2 text-sm text-inkmuted">Your funnel, priority spread, weekly activity and brief usage.</p>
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
