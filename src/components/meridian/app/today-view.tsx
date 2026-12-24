"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, CheckCircle2, ChevronRight, Circle, ListChecks, Plus, Sparkles, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { TodayCalls } from "./today-calls";
import ResearchHandoffCard from "./research-handoff-card";
import { api, type CampaignSummaryDto, type PlanDto, type ProspectDto, type StatsDto, type UserDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type CallRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "score" | "status" | "briefPending" | "watchedAt" | "outcome" | "recentSignal"
> & { campaign: { id: string; name: string }; canEdit: boolean };

type BriefsUsage = { briefsUsed: number; briefLimit: number; plan: string; active?: boolean } | null;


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
/* Onboarding rail + next-best-action                                  */
/* ------------------------------------------------------------------ */

type OnboardingStep = {
  key: string;
  title: string;
  desc: string;
  done: boolean;
  href: string;
};

type NextAction = {
  icon: ReactNode;
  title: string;
  detail: string;
  label: string;
  onClick: () => void;
};

/** The four-step product loop as a live checklist; hides once every step is done. */
function OnboardingRail({
  steps,
  navigate,
  className,
}: {
  steps: OnboardingStep[];
  navigate: (hash: string) => void;
  className?: string;
}) {
  const current = steps.findIndex((step) => !step.done);
  return (
    <ol className={cn("grid gap-2 sm:grid-cols-2 xl:grid-cols-4", className)} aria-label="Getting started path">
      {steps.map((step, index) => {
        const isCurrent = index === current;
        return (
          <li key={step.key}>
            <button
              type="button"
              onClick={() => navigate(step.href)}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "h-full w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                step.done
                  ? "border-line bg-bg2/60"
                  : isCurrent
                    ? "border-goldline bg-goldsoft"
                    : "border-line bg-panel hover:border-line2",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="mono-label">Step {index + 1}</span>
                {step.done ? (
                  <CheckCircle2 className="size-4 flex-none text-gold" aria-label="Done" />
                ) : isCurrent ? (
                  <span className="rounded-full bg-gold px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.08em] text-white">
                    Up next
                  </span>
                ) : (
                  <Circle className="size-4 flex-none text-inkfaint" aria-hidden="true" />
                )}
              </span>
              <span className={cn("mt-2 block text-sm font-semibold tracking-tight", step.done ? "text-inkmuted" : "text-ink")}>
                {step.title}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-inkfaint">{step.desc}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Contextual next-best-action strip, derived from real workspace state. */
function NextActionCard({ action }: { action: NextAction }) {
  return (
    <section
      role="note"
      aria-label="Suggested next step"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-goldline bg-goldsoft px-4 py-3"
    >
      <span className="grid size-9 flex-none place-items-center rounded-full border border-goldline bg-panel text-gold">
        {action.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold tracking-tight text-ink">{action.title}</p>
        <p className="mt-0.5 text-xs text-inkmuted">{action.detail}</p>
      </div>
      <Button size="sm" className="min-h-10" onClick={action.onClick}>
        {action.label} <ChevronRight className="size-3.5" aria-hidden="true" />
      </Button>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Today — the home route: next action, onboarding path, outreach queue */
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
  const [stats, setStats] = useState<StatsDto | null>(null);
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
    setStats(statsResult?.stats ?? null);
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
  const activeCampaigns = (campaigns ?? []).filter((campaign) => campaign.status !== "archived");
  const openCampaigns = (campaigns ?? []).filter((campaign) => !campaign.isSample && campaign.status !== "archived");

  /* Next-best-action inputs, derived from real workspace state. */
  const readyRows = (rows ?? []).filter(
    (row) => !row.briefPending && row.outcome !== "not_a_fit" && ["researched", "contacted", "qualified"].includes(row.status),
  );
  const briefsRemaining = accountUsage
    ? accountUsage.plan === "unlimited"
      ? Number.POSITIVE_INFINITY
      : Math.max(0, accountUsage.briefLimit - accountUsage.briefsUsed)
    : null;
  const campaignsAwaitingResearch = openCampaigns
    .filter((campaign) => campaign.prospectCount > campaign.researched)
    .sort((a, b) => (b.prospectCount - b.researched) - (a.prospectCount - a.researched));

  const isEmptyAccount = !hasRealCampaign && !sampleCampaign && (rows ?? []).length === 0;

  /* The product loop (define buyer → source → review evidence → act) as a live checklist. */
  const steps: OnboardingStep[] = [
    {
      key: "define",
      title: "Define your buyer",
      desc: "Create a campaign with the roles, industries and regions you target.",
      done: openCampaigns.length > 0,
      href: "#/app/new",
    },
    {
      key: "source",
      title: "Bring in prospects",
      desc: "Find people on the open web, import a spreadsheet, or connect Apollo or Lusha.",
      done: (stats?.prospects ?? 0) > 0,
      href: openCampaigns[0] ? `#/app/campaigns/${openCampaigns[0].id}` : "#/app/new",
    },
    {
      key: "review",
      title: "Review the evidence",
      desc: "Open each brief to see fit, buying signals and the sources behind them.",
      done: (stats?.researched ?? 0) > 0,
      href: "#/app/prospects",
    },
    {
      key: "act",
      title: "Act on your list",
      desc: "Prioritize, save to your watchlist, draft messages and update CRM status.",
      done: (stats?.contacted ?? 0) > 0,
      href: "#/app/prospects",
    },
  ];
  const onboardingDone = steps.every((step) => step.done);

  /* One suggested next step at a time, in priority order. */
  const nextAction: NextAction | null = (() => {
    if (loading) return null;
    if (isEmptyAccount) return null; // the onboarding panel owns the first action
    if (readyRows.length > 0) {
      return {
        icon: <ListChecks className="size-4" aria-hidden="true" />,
        title: `${readyRows.length} prospect${readyRows.length === 1 ? " is" : "s are"} ready to contact`,
        detail: "Briefs are researched with buying signals and sources — start with the highest score.",
        label: "Work the call list",
        onClick: () => navigate("#/app/prospects"),
      };
    }
    const target = campaignsAwaitingResearch[0];
    if (target) {
      const waiting = target.prospectCount - target.researched;
      return {
        icon: <Sparkles className="size-4" aria-hidden="true" />,
        title: `“${target.name}” has ${waiting} lead${waiting === 1 ? "" : "s"} waiting on research`,
        detail:
          briefsRemaining === null || briefsRemaining === Number.POSITIVE_INFINITY
            ? "Run a research round to generate briefs for the next leads in the queue."
            : `${briefsRemaining} brief${briefsRemaining === 1 ? "" : "s"} left this month — run research to fill the queue.`,
        label: "Open campaign",
        onClick: () => navigate(`#/app/campaigns/${target.id}`),
      };
    }
    if (briefsRemaining === 0) {
      return {
        icon: <TrendingUp className="size-4" aria-hidden="true" />,
        title: "Briefs used up — new research is paused",
        detail: "Campaigns, saved briefs and exports stay available. Pick a plan to resume research.",
        label: "Manage plan",
        onClick: () => navigate("#/pricing"),
      };
    }
    return null;
  })();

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
      ) : isEmptyAccount ? (
        <section className="mt-4 overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-start gap-3 p-4 sm:p-5">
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
            </div>
          </div>
          <div className="border-t border-line px-4 pb-4 pt-3 sm:px-5">
            <OnboardingRail steps={steps} navigate={navigate} />
          </div>
          <div className="border-t border-line bg-bg2/60 px-4 pb-5 sm:px-5">
            <p className="mono-label pt-3">What a brief looks like</p>
            <GhostPreview variant="brief" />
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

          {nextAction && <NextActionCard action={nextAction} />}

          {!onboardingDone && (
            <section className="mt-4 rounded-xl border border-line bg-panel p-3.5 sm:p-4" aria-label="How Meridian works">
              <p className="mono-label mb-3">How Meridian works</p>
              <OnboardingRail steps={steps} navigate={navigate} />
            </section>
          )}

          {(stats?.researched ?? 0) > 0 && (
            <WorkspaceMetrics stats={stats} campaignLimit={stats?.campaignLimit} />
          )}

          <div className="desk-day-grid mt-4">
            <TodayCalls navigate={navigate} prospects={rows} />
            <aside className="min-w-0 space-y-4" aria-label="Campaign and research overview">
              <section className="overflow-hidden rounded-xl border border-line bg-panel">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold"><Target className="size-4 text-gold" aria-hidden="true" /> Campaigns</h2>
                  <Button variant="ghost" size="sm" className="min-h-10" onClick={() => navigate("#/app/campaigns")}>View all</Button>
                </header>
                {activeCampaigns.length ? (
                  <ul className="divide-y divide-line">
                    {activeCampaigns.slice(0, 5).map((campaign) => (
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
                  <h2 className="text-sm font-semibold">Research usage</h2>
                  <div className="mt-3">
                    {accountUsage.plan === "unlimited" ? (
                      <p className="text-sm text-inkmuted">{accountUsage.briefsUsed} briefs used this month · Unlimited plan</p>
                    ) : <UsageBar label="Briefs" used={accountUsage.briefsUsed} limit={accountUsage.briefLimit} countLabel="briefs used this month" />}
                  </div>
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
