"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, ChevronRight, ListChecks, Plus, Sparkles, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { TodayCalls, type CallQueue } from "./today-calls";
import ResearchHandoffCard from "./research-handoff-card";
import { api, type CampaignSummaryDto, type PlanDto, type ProspectDto, type StatsDto, type UserDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type CallRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "score" | "status" | "briefPending" | "watchedAt" | "outcome" | "recentSignal"
> & { campaign: { id: string; name: string }; canEdit: boolean };

type BriefsUsage = { briefsUsed: number; briefLimit: number; plan: string; active?: boolean; trialEndsAt?: string | null } | null;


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
/* Today — mission control: since-yesterday strip, AI recommendation,  */
/* the ranked call list and the trial card. Zero new endpoints: the    */
/* strip reads /api/stats + /api/prospects/workspace, the queue feeds  */
/* both the strip and the call list from /api/prospects/daily-calls,   */
/* and the recommendation line reuses the command-center endpoint.     */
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
  const [queue, setQueue] = useState<CallQueue | null>(null);
  const [queueError, setQueueError] = useState("");
  /* { loading: true } until the recommendation request settles; updated only
     in async callbacks so refreshes never flip state synchronously. */
  const [rec, setRec] = useState<{ loading: boolean; value: { headline: string; body: string } | null }>({ loading: true, value: null });
  const [leadsSinceYesterday, setLeadsSinceYesterday] = useState<number | null>(null);
  const [busy, setBusy] = useState<"sample" | null>(null);
  const [notice, setNotice] = useState("");
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const [campaignResult, prospectResult] = await Promise.all([
      api.listCampaigns().catch(() => ({ campaigns: [] as CampaignSummaryDto[] })),
      fetch("/api/prospects/workspace?filter=all&page=1", { cache: "no-store" })
        .then(async (response) => (response.ok ? response.json() : { prospects: [], total: 0 }))
        .catch(() => ({ prospects: [], total: 0 })),
    ]);
    setCampaigns(campaignResult.campaigns);
    setRows(prospectResult.prospects ?? []);
    /* One queue request feeds both the since-yesterday strip (follow-ups
       due) and the call list (due + ready sections). */
    await fetch(`/api/prospects/daily-calls?end=${encodeURIComponent(end.toISOString())}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load scheduled follow-ups.");
        return response.json() as Promise<CallQueue>;
      })
      .then((nextQueue) => {
        setQueue(nextQueue);
        setQueueError("");
      })
      .catch(() => setQueueError("Could not load scheduled follow-ups."));
  }, [version]);

  useEffect(() => {
    void load();
  }, [load]);

  /* The AI recommendation is the slowest call (server-side LLM) — fetch it
     separately and fail soft so the strip renders immediately without it. */
  useEffect(() => {
    let alive = true;
    api
      .getCommandRecommendation()
      .then(({ recommendation: next }) => {
        if (!alive) return;
        setRec({ loading: false, value: next ?? null });
      })
      .catch(() => {
        if (!alive) return;
        setRec({ loading: false, value: null });
      });
    return () => {
      alive = false;
    };
  }, [version]);

  /* Leads added since yesterday = the last two buckets of /api/stats weekly
     (yesterday's full day + today so far). */
  useEffect(() => {
    let alive = true;
    api
      .getStats()
      .then(({ stats }) => {
        if (!alive) return;
        const weekly = stats.weekly;
        const yesterday = weekly[weekly.length - 2]?.count ?? 0;
        const today = weekly[weekly.length - 1]?.count ?? 0;
        setLeadsSinceYesterday(yesterday + today);
      })
      .catch(() => {
        if (alive) setLeadsSinceYesterday(null);
      });
    return () => {
      alive = false;
    };
  }, [version]);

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

  /* Leads carrying a signal dated yesterday or today. The workspace page
     caps at 25 rows (score-ranked), which covers trial-scale call lists. */
  const yesterdayISO = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const freshSignals = rows ? rows.filter((row) => row.recentSignal && row.recentSignal.date >= yesterdayISO).length : null;

  const followUpsDue = queue?.due.length ?? null;
  const briefsLeft = accountUsage && accountUsage.plan !== "unlimited" ? Math.max(0, accountUsage.briefLimit - accountUsage.briefsUsed) : null;
  const trialDaysLeft = (() => {
    if (!accountUsage?.trialEndsAt || accountUsage.plan !== "trial") return null;
    const ms = new Date(accountUsage.trialEndsAt).getTime() - Date.now();
    return Number.isFinite(ms) ? Math.max(0, Math.ceil(ms / 86400000)) : null;
  })();

  const pulseTiles: { label: string; value: number | string | null; caption: string; hot?: boolean }[] = [
    { label: "Leads added", value: leadsSinceYesterday, caption: "since yesterday morning" },
    { label: "Signals", value: freshSignals, caption: "leads with fresh signals" },
    { label: "Follow-ups due", value: queue ? queue.due.length : null, caption: "commitments for today", hot: (queue?.due.length ?? 0) > 0 },
    {
      label: "Briefs left",
      value: briefsLeft !== null ? briefsLeft : accountUsage?.plan === "unlimited" ? "Unlimited" : null,
      caption: accountUsage?.plan === "unlimited" ? "on your plan" : "in your trial",
    },
  ];

  return (
    <div className="desk-page">
      <header className="desk-page-header">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-inkfaint">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-3xl">
            Today
          </h1>
          <p className="mt-1.5 text-sm text-inkmuted">
            {greeting}, <span className="desk-voice text-[15px] text-ink">{firstName}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" onClick={() => navigate("#/app/new")}>
            <Plus className="h-4 w-4" /> New campaign
          </Button>
          <Button variant="outline" className="min-h-11 bg-panel" onClick={() => navigate("#/app/prospects")}>
            <ListChecks className="h-4 w-4" /> Work the call list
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
      ) : !hasRealCampaign && !sampleCampaign && rows.length === 0 ? (
        /* First run — a three-step path instead of a single CTA. The sample
           workspace stays available as a secondary link, not a competing one. */
        <section className="mt-4 rounded-xl border border-line bg-panel p-5 sm:p-6">
          <p className="mono-label">Getting started</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink">Three steps to your first call</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-inkmuted">
            Your trial includes {accountUsage?.plan === "unlimited" ? "unlimited" : accountUsage?.briefLimit ?? 20} briefs —
            enough to research a full call list before you pay anything.
          </p>
          <ol className="mt-5 space-y-3">
            <li className="flex flex-wrap items-start gap-3 rounded-xl border border-goldline bg-goldsoft/40 px-4 py-3.5">
              <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full bg-gold font-mono text-xs font-semibold text-white">1</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Describe your buyer</p>
                <p className="mt-0.5 text-sm leading-relaxed text-inkmuted">
                  What you sell, who buys it, where they are. Meridian turns it into a campaign and a target list.
                </p>
              </div>
              <Button className="min-h-9 flex-none" onClick={() => navigate("#/app/new")}>
                <Plus className="size-4" /> Create your first campaign
              </Button>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-line px-4 py-3.5">
              <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full border border-line bg-bg2 font-mono text-xs font-semibold text-inkmuted">2</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Watch your first briefs land</p>
                <p className="mt-0.5 text-sm leading-relaxed text-inkmuted">
                  Research runs on its own — score, why-now and sources for every lead, right on this page.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 rounded-xl border border-line px-4 py-3.5">
              <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full border border-line bg-bg2 font-mono text-xs font-semibold text-inkmuted">3</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Send your first message</p>
                <p className="mt-0.5 text-sm leading-relaxed text-inkmuted">
                  Open a brief, check the why-now, and draft the intro in a click.
                </p>
              </div>
            </li>
          </ol>
          <p className="mt-5 text-sm text-inkmuted">
            Just exploring?{" "}
            <button
              type="button"
              disabled={busy === "sample"}
              onClick={() => void toggleSample("add")}
              className="font-semibold text-gold2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
            >
              {busy === "sample" ? "Loading sample…" : "Load a sample workspace"}
            </button>{" "}
            — fictional leads with full briefs, no briefs charged.
          </p>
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

          {/* Since-yesterday strip + AI recommendation — what changed, what the
              desk thinks you should do next. */}
          <section aria-label="Workspace pulse" className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
            <div className="border-b border-line px-4 py-2.5 sm:px-5">
              <p className="mono-label">Since yesterday</p>
            </div>
            <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
              {pulseTiles.map((tile) => (
                <div key={tile.label} className="bg-panel px-4 py-3 sm:px-5">
                  <dt className="mono-label">{tile.label}</dt>
                  <dd
                    className={cn(
                      "mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink",
                      tile.hot && "text-[var(--heat)]",
                    )}
                  >
                    {tile.value ?? "—"}
                  </dd>
                  <p className="mt-0.5 text-[11px] text-inkfaint">{tile.caption}</p>
                </div>
              ))}
            </dl>
            {rec.loading ? (
              <p role="status" className="border-t border-line px-4 py-3 text-sm text-inkfaint sm:px-5">
                Reading your desk…
              </p>
            ) : rec.value ? (
              <div className="flex items-start gap-2.5 border-t border-line bg-bg2/60 px-4 py-3 sm:px-5">
                <Sparkles className="mt-1 size-4 flex-none text-gold" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="desk-voice text-[16px] leading-snug text-ink">{rec.value.headline}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-inkmuted">{rec.value.body}</p>
                </div>
              </div>
            ) : null}
          </section>

          <div className="desk-day-grid mt-4">
            <TodayCalls
              navigate={navigate}
              prospects={rows}
              queue={queue}
              queueError={queueError}
              onRefresh={() => setVersion((value) => value + 1)}
            />
            <aside className="min-w-0 space-y-4" aria-label="Campaign and trial overview">
              <section className="overflow-hidden rounded-xl border border-line bg-panel">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold"><Target className="size-4 text-gold" aria-hidden="true" /> Campaigns</h2>
                  <Button variant="ghost" size="sm" className="min-h-10" onClick={() => navigate("#/app/campaigns")}>View all</Button>
                </header>
                {(campaigns ?? []).filter((campaign) => campaign.status !== "archived").length ? (
                  <ul className="divide-y divide-line">
                    {(campaigns ?? []).filter((campaign) => campaign.status !== "archived").slice(0, 5).map((campaign) => (
                      <li key={campaign.id}>
                        <button type="button" className="flex min-h-14 w-full min-w-0 items-center gap-2 px-4 py-2.5 text-left hover:bg-bg2 focus-visible:outline-2 focus-visible:-outline-offset-2"
                          onClick={() => navigate(`#/app/campaigns/${campaign.id}`)}>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{campaign.name}</span>
                            <span className="mt-1 block text-xs text-inkmuted">{campaign.researched} of {campaign.prospectCount} leads researched</span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-inkmuted" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="px-4 py-3 text-sm text-inkmuted">No open campaigns.</p>}
              </section>
              {accountUsage && (
                <section className="rounded-xl border border-line bg-panel p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Trial</h2>
                    <span className="rounded-full bg-goldsoft px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.08em] text-gold2">
                      <span className="capitalize">{accountUsage.plan}</span>
                    </span>
                  </div>
                  <p className="mt-2.5 text-2xl font-semibold tracking-[-0.02em] text-ink">
                    {accountUsage.plan === "unlimited" ? "Unlimited" : briefsLeft}
                    <span className="ml-1.5 text-sm font-normal text-inkmuted">briefs left</span>
                  </p>
                  <div className="mt-2.5">
                    {accountUsage.plan === "unlimited" ? (
                      <p className="text-sm text-inkmuted">{accountUsage.briefsUsed} briefs used this month</p>
                    ) : (
                      <UsageBar label="Briefs" used={accountUsage.briefsUsed} limit={accountUsage.briefLimit} countLabel="briefs used this month" />
                    )}
                  </div>
                  {trialDaysLeft !== null && (
                    <p className="mt-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-inkmuted">
                      {trialDaysLeft} {trialDaysLeft === 1 ? "day" : "days"} left in trial
                    </p>
                  )}
                  {accountUsage.plan !== "unlimited" && (
                    <button
                      type="button"
                      onClick={() => navigate("#/pricing")}
                      className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-gold2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      View plans <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </button>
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
    <div className="desk-page">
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
