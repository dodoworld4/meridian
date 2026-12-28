"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Plus, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Spinner, UsageBar } from "@/components/meridian/app/ui-bits";
import { WorkspaceMetrics } from "./workspace-metrics";
import { WeeklyActivity } from "./weekly-activity";
import { QueueInspector } from "./queue-inspector";
import ResearchHandoffCard from "./research-handoff-card";
import {
  api,
  type CampaignSummaryDto,
  type PlanDto,
  type ProspectDto,
  type SignalDto,
  type StatsDto,
  type UserDto,
} from "@/lib/client-api";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { cn } from "@/lib/utils";

type CallRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "score" | "status" | "briefPending" | "watchedAt" | "outcome" | "recentSignal"
> & { campaign: { id: string; name: string }; canEdit: boolean };

type DueCall = Pick<ProspectDto, "id" | "name" | "title" | "company" | "score" | "followUpAt" | "campaignId">;
type QueuePayload = { due: DueCall[]; ready: CallRow[]; pending: number };
type BriefsUsage = { briefsUsed: number; briefLimit: number; plan: string; active?: boolean } | null;
type Navigate = (hash: string) => void;
type DeskTab = "queue" | "hot" | "signals" | "campaigns";

function pctOf(value: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((value / total) * 100);
}

function tierOf(score: number): "hot" | "warm" | "none" {
  if (score >= 85) return "hot";
  if (score >= 65) return "warm";
  return "none";
}

function dueBadge(iso: string | null | undefined): { label: string; overdue: boolean } | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const now = Date.now();
  const overdue = t < now;
  const d = new Date(t);
  return {
    label: overdue
      ? `Overdue · ${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    overdue,
  };
}

/** Ghosted preview used by InsightsView when empty. */
export function GhostPreview({ variant }: { variant: "brief" | "chart" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none mt-5 select-none opacity-45">
      {variant === "brief" ? (
        <div className="rounded-lg border border-line bg-panel p-4 text-left">
          <div className="h-3 w-32 rounded bg-ink/10" />
          <div className="mt-3 space-y-2">
            <div className="h-2.5 w-3/4 rounded bg-ink/10" />
            <div className="h-2.5 w-2/3 rounded bg-ink/10" />
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((card) => (
            <div key={card} className="rounded-lg border border-line bg-panel p-4">
              <div className="h-2.5 w-20 rounded bg-ink/10" />
              <div className="mt-4 flex h-16 items-end gap-2">
                {[40, 70, 55, 90, 60].map((height, bar) => (
                  <div key={bar} className="flex-1 rounded-t bg-ink/10" style={{ height: `${height}%` }} />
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
/* Home — Meridian Execution Desk (Attio × Linear × Common Room)       */
/* Real working outbound workbench above the fold:                     */
/*   1. Compact 1-row Pace & Pipeline bar (clickable drill-downs)      */
/*   2. Split-pane Queue (Call queue / Hot 85+ / Signals / Campaigns)  */
/*      + live inline Brief, Call Script & One-Click Outcome Logger    */
/*   3. Quiet 3-column bottom band (Funnel · Weekly cadence · Health)  */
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
  const [queue, setQueue] = useState<QueuePayload | null>(null);
  const [stats, setStats] = useState<StatsDto | null>(null);
  const [signals, setSignals] = useState<SignalDto[] | null>(null);
  const [tab, setTab] = useState<DeskTab>("queue");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"sample" | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const [campaignResult, prospectResult, queueResult, statsResult] = await Promise.all([
      api.listCampaigns().catch(() => ({ campaigns: [] as CampaignSummaryDto[] })),
      fetch("/api/prospects/workspace?filter=all&page=1", { cache: "no-store" })
        .then(async (response) => (response.ok ? response.json() : { prospects: [], total: 0 }))
        .catch(() => ({ prospects: [], total: 0 })),
      fetch("/api/prospects/daily-calls?end=" + encodeURIComponent(end.toISOString()), { cache: "no-store" })
        .then(async (response) => (response.ok ? (response.json() as Promise<QueuePayload>) : null))
        .catch(() => null),
      api.getStats().catch(() => null),
    ]);
    setCampaigns(campaignResult.campaigns);
    setRows(prospectResult.prospects ?? []);
    if (queueResult) setQueue(queueResult);
    if (statsResult) setStats(statsResult.stats);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Load signals read-only from top active campaigns
  useEffect(() => {
    if (!campaigns) return;
    const targets = campaigns.filter((c) => c.status !== "archived").slice(0, 4);
    let alive = true;
    Promise.all(targets.map((c) => api.getSignals(c.id).catch(() => null)))
      .then((results) => {
        if (!alive) return;
        const merged = results.flatMap((r) => r?.signals ?? []);
        merged.sort((a, b) => (b.detectedAt || "").localeCompare(a.detectedAt || ""));
        setSignals(merged.slice(0, 20));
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
          ? "Sample workspace loaded — fictional leads with full briefs, no briefs charged."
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

  const loading = campaigns === null || rows === null;
  const activeCampaigns = useMemo(
    () => (campaigns ?? []).filter((c) => c.status !== "archived"),
    [campaigns],
  );
  const campaignNameMap = useMemo(
    () => new Map(activeCampaigns.map((c) => [c.id, c.name])),
    [activeCampaigns],
  );
  const sampleCampaign = campaigns?.find((c) => c.isSample);
  const hasRealCampaign = Boolean(campaigns?.some((c) => !c.isSample));

  const rankedMap = useMemo(() => new Map((rows ?? []).map((r) => [r.id, r])), [rows]);

  // Build ordered call queue: follow-ups due first, then ready briefs sorted by score
  const dueRows = useMemo(() => queue?.due ?? [], [queue]);
  const readyRows = useMemo(() => {
    const dueIds = new Set(dueRows.map((d) => d.id));
    const merged = new Map<string, { id: string; name: string; title: string | null; company: string | null; score: number; campaignName?: string; signalText?: string }>();
    for (const r of queue?.ready ?? []) {
      if (dueIds.has(r.id)) continue;
      const full = rankedMap.get(r.id);
      merged.set(r.id, {
        id: r.id,
        name: r.name,
        title: r.title,
        company: r.company,
        score: r.score,
        campaignName: full?.campaign?.name,
        signalText: full?.recentSignal?.headline,
      });
    }
    for (const r of rows ?? []) {
      if (dueIds.has(r.id) || merged.has(r.id)) continue;
      if (!r.briefPending && r.outcome !== "not_a_fit" && ["researched", "contacted", "qualified"].includes(r.status)) {
        merged.set(r.id, {
          id: r.id,
          name: r.name,
          title: r.title,
          company: r.company,
          score: r.score,
          campaignName: r.campaign.name,
          signalText: r.recentSignal?.headline,
        });
      }
    }
    return Array.from(merged.values()).sort((a, b) => b.score - a.score);
  }, [dueRows, queue, rows, rankedMap]);

  const hotRows = useMemo(
    () => (rows ?? []).filter((r) => r.score >= 85 && r.outcome !== "not_a_fit").sort((a, b) => b.score - a.score),
    [rows],
  );

  // Ordered IDs for keyboard navigation and auto-advance after logging
  const activeListIds = useMemo(() => {
    if (tab === "queue") return [...dueRows.map((d) => d.id), ...readyRows.map((r) => r.id)];
    if (tab === "hot") return hotRows.map((r) => r.id);
    if (tab === "signals") return (signals ?? []).map((s) => s.prospectId);
    return [];
  }, [tab, dueRows, readyRows, hotRows, signals]);

  // Auto-select the highest priority item on first load
  useEffect(() => {
    if (selectedId || activeListIds.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedId(activeListIds[0]);
  }, [selectedId, activeListIds]);

  function handleListKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "j" && e.key !== "k") return;
    if (activeListIds.length === 0) return;
    e.preventDefault();
    const cur = selectedId ? activeListIds.indexOf(selectedId) : -1;
    const nextIdx = e.key === "ArrowDown" || e.key === "j"
      ? Math.min(cur + 1, activeListIds.length - 1)
      : Math.max(cur - 1, 0);
    if (activeListIds[nextIdx]) setSelectedId(activeListIds[nextIdx]);
  }

  function handleProspectUpdated(_updated: ProspectDto, advance?: boolean) {
    if (advance && selectedId) {
      const idx = activeListIds.indexOf(selectedId);
      const next = activeListIds[idx + 1] ?? activeListIds[idx - 1] ?? null;
      if (next && next !== selectedId) setSelectedId(next);
    }
    void load();
  }

  const prospectsTotal = stats?.prospects ?? rows?.length ?? 0;
  const researched = stats?.researched ?? activeCampaigns.reduce((a, c) => a + c.researched, 0);
  const contacted = stats?.contacted ?? (rows ?? []).filter((r) => r.status === "contacted" || r.status === "qualified").length;
  const hotCount = stats?.hot ?? activeCampaigns.reduce((a, c) => a + c.hot, 0);
  const meetings = stats?.meetings ?? 0;
  const researching = (rows ?? []).filter((r) => r.briefPending).length;
  const researchPct = pctOf(researched, prospectsTotal);
  const contactPct = pctOf(contacted, researched);
  const queueTotal = dueRows.length + readyRows.length;

  const selectedCampaignName = selectedId
    ? rankedMap.get(selectedId)?.campaign?.name ??
      campaignNameMap.get(dueRows.find((d) => d.id === selectedId)?.campaignId ?? "") ??
      undefined
    : undefined;

  const campaignTableRows = useMemo(
    () => [...activeCampaigns].sort((a, b) => b.prospectCount - a.prospectCount),
    [activeCampaigns],
  );
  const campaignTotals = useMemo(
    () =>
      campaignTableRows.reduce(
        (acc, c) => ({
          leads: acc.leads + c.prospectCount,
          researched: acc.researched + c.researched,
          contacted: acc.contacted + c.contacted,
          hot: acc.hot + c.hot,
          scoreSum: acc.scoreSum + c.avgScore,
        }),
        { leads: 0, researched: 0, contacted: 0, hot: 0, scoreSum: 0 },
      ),
    [campaignTableRows],
  );

  return (
    <div className="md-desk" onKeyDown={handleListKeyDown}>
      {/* Compact 1-row Pace & Pipeline bar (clickable drill-downs) */}
      <div className="md-pace-bar" role="region" aria-label="Workspace metrics">
        <button type="button" className="md-pace-item" onClick={() => setTab("queue")}>
          <span className="md-pace-label">
            <span className="md-dot" data-tone={dueRows.length > 0 ? "rose" : "pos"} aria-hidden="true" />
            Queue due
          </span>
          <span className="md-pace-val">{dueRows.length}</span>
        </button>
        <button type="button" className="md-pace-item" onClick={() => setTab("hot")}>
          <span className="md-pace-label">
            <span className="md-dot" data-tone="amber" aria-hidden="true" />
            Hot 85+
          </span>
          <span className="md-pace-val text-[var(--heat)]">{hotCount}</span>
        </button>
        <button type="button" className="md-pace-item" onClick={() => navigate("#/app/prospects")}>
          <span className="md-pace-label">Researched</span>
          <span className="md-pace-val">
            {researched.toLocaleString()}
            <span className="text-[11px] font-normal text-inkghost">/ {prospectsTotal.toLocaleString()}</span>
            {researchPct !== null && (
              <span className="md-pace-pct" data-level={researchPct >= 75 ? "high" : researchPct < 30 ? "low" : undefined}>
                {researchPct}%
              </span>
            )}
          </span>
        </button>
        <button type="button" className="md-pace-item" onClick={() => navigate("#/app/crm")}>
          <span className="md-pace-label">Contacted</span>
          <span className="md-pace-val">
            {contacted.toLocaleString()}
            {contactPct !== null && (
              <span className="md-pace-pct" data-level={contactPct >= 25 ? "high" : contactPct < 10 ? "low" : undefined}>
                {contactPct}%
              </span>
            )}
          </span>
        </button>
        <button type="button" className="md-pace-item" onClick={() => navigate("#/app/insights")}>
          <span className="md-pace-label">Meetings</span>
          <span className="md-pace-val">{meetings}</span>
        </button>
        <div className="md-pace-item !flex-none">
          <span className="md-pace-label">
            {researching > 0 ? (
              <>
                <Spinner className="size-3 text-gold" />
                <span className="text-gold">{researching} researching</span>
              </>
            ) : (
              <>
                <span className="md-dot" data-tone="pos" aria-hidden="true" />
                Idle
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => void load(true)}
            aria-label="Refresh workspace"
            title="Refresh queue"
            className="grid size-6 place-items-center rounded text-inkfaint transition-colors hover:bg-bg2 hover:text-ink"
          >
            <RefreshCw className={cn("size-3", refreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="border-b border-line bg-goldsoft px-4 py-2 text-[12.5px] text-gold2">
          {notice}
        </p>
      )}
      <div className="empty:hidden px-4 pt-3"><ResearchHandoffCard navigate={navigate} /></div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-24">
          <Spinner className="text-gold" />
        </div>
      ) : !hasRealCampaign && !sampleCampaign && (rows?.length ?? 0) === 0 ? (
        <WelcomeRail
          navigate={navigate}
          busy={busy === "sample"}
          onAddSample={() => void toggleSample("add")}
          briefLimit={accountUsage?.plan === "unlimited" ? undefined : accountUsage?.briefLimit ?? 20}
        />
      ) : (
        <>
          {sampleCampaign && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#f9fafb] px-4 py-2 text-[12px]">
              <span className="text-inkmuted">Sample workspace loaded — fictional leads with full briefs.</span>
              <button
                type="button"
                disabled={busy === "sample"}
                onClick={() => void toggleSample("remove")}
                className="font-medium text-ink underline-offset-2 hover:underline"
              >
                {busy === "sample" ? "Removing…" : "Remove sample"}
              </button>
            </div>
          )}

          {/* Main above-the-fold split-pane workbench */}
          <div className="md-workbench">
            {/* LEFT: Prioritized Action Queue */}
            <section className="md-queue-pane" aria-label="Execution queue">
              <div className="md-tabs" role="tablist" aria-label="Queue views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "queue"}
                  data-active={tab === "queue" ? "true" : "false"}
                  className="md-tab"
                  onClick={() => setTab("queue")}
                >
                  Call queue
                  <span className="md-tab-count">{queueTotal}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "hot"}
                  data-active={tab === "hot" ? "true" : "false"}
                  className="md-tab"
                  onClick={() => setTab("hot")}
                >
                  Hot 85+
                  <span className="md-tab-count">{hotRows.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "signals"}
                  data-active={tab === "signals" ? "true" : "false"}
                  className="md-tab"
                  onClick={() => setTab("signals")}
                >
                  Signals
                  <span className="md-tab-count">{signals?.length ?? 0}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "campaigns"}
                  data-active={tab === "campaigns" ? "true" : "false"}
                  className="md-tab"
                  onClick={() => setTab("campaigns")}
                >
                  Campaigns
                  <span className="md-tab-count">{activeCampaigns.length}</span>
                </button>
              </div>

              <div className="md-queue-scroll">
                {tab === "queue" && (
                  <>
                    {dueRows.length === 0 && readyRows.length === 0 ? (
                      <div className="px-6 py-16 text-center">
                        <p className="text-[13.5px] font-semibold text-ink">Queue is clear</p>
                        <p className="mt-1 text-[12.5px] text-inkmuted">
                          {queue?.pending
                            ? `${queue.pending} prospect${queue.pending === 1 ? "" : "s"} still need research briefs.`
                            : "Add leads to a campaign and run research to populate your daily queue."}
                        </p>
                        <Button size="sm" variant="outline" className="mt-4 h-8 text-xs" onClick={() => navigate("#/app/prospects")}>
                          View all prospects
                        </Button>
                      </div>
                    ) : (
                      <>
                        {dueRows.length > 0 && (
                          <div>
                            <div className="md-group-head">
                              <span>Follow-ups due</span>
                              <span className="font-mono text-[10px]">{dueRows.length}</span>
                            </div>
                            {dueRows.map((d) => {
                              const badge = dueBadge(d.followUpAt);
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  data-active={selectedId === d.id ? "true" : undefined}
                                  onClick={() => setSelectedId(d.id)}
                                  className="md-qrow"
                                >
                                  <span className="md-dot" data-tone={badge?.overdue ? "rose" : "amber"} aria-hidden="true" />
                                  <span className="min-w-0">
                                    <span className="md-qrow-title">
                                      <span className="md-qrow-name">{d.name}</span>
                                      <span className="md-qrow-role">
                                        {[d.title, d.company].filter(Boolean).join(" · ") || "Role unavailable"}
                                      </span>
                                    </span>
                                    <span className="md-qrow-why">
                                      {badge ? badge.label : "Scheduled follow-up"}
                                      {campaignNameMap.get(d.campaignId) ? ` · ${campaignNameMap.get(d.campaignId)}` : ""}
                                    </span>
                                  </span>
                                  <span className="md-score" data-tier={tierOf(d.score)}>
                                    {d.score > 0 ? d.score : "—"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {readyRows.length > 0 && (
                          <div>
                            <div className="md-group-head">
                              <span>Ready to contact</span>
                              <span className="font-mono text-[10px]">{readyRows.length}</span>
                            </div>
                            {readyRows.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                data-active={selectedId === r.id ? "true" : undefined}
                                onClick={() => setSelectedId(r.id)}
                                className="md-qrow"
                              >
                                <span className="md-dot" data-tone={r.score >= 85 ? "amber" : "pos"} aria-hidden="true" />
                                <span className="min-w-0">
                                  <span className="md-qrow-title">
                                    <span className="md-qrow-name">{r.name}</span>
                                    <span className="md-qrow-role">
                                      {[r.title, r.company].filter(Boolean).join(" · ") || "Role unavailable"}
                                    </span>
                                  </span>
                                  <span className="md-qrow-why">
                                    {r.signalText || r.campaignName || "Brief ready to review"}
                                  </span>
                                </span>
                                <span className="md-score" data-tier={tierOf(r.score)}>
                                  {r.score > 0 ? r.score : "—"}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {tab === "hot" && (
                  <>
                    {hotRows.length === 0 ? (
                      <div className="px-6 py-16 text-center text-[12.5px] text-inkmuted">
                        No leads scored 85+ yet. Run AI research on a campaign to surface high-priority prospects.
                      </div>
                    ) : (
                      hotRows.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          data-active={selectedId === r.id ? "true" : undefined}
                          onClick={() => setSelectedId(r.id)}
                          className="md-qrow"
                        >
                          <span className="md-dot" data-tone="amber" aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="md-qrow-title">
                              <span className="md-qrow-name">{r.name}</span>
                              <span className="md-qrow-role">{[r.title, r.company].filter(Boolean).join(" · ")}</span>
                            </span>
                            <span className="md-qrow-why">
                              {r.recentSignal?.headline || r.campaign.name}
                            </span>
                          </span>
                          <span className="md-score" data-tier="hot">{r.score}</span>
                        </button>
                      ))
                    )}
                  </>
                )}

                {tab === "signals" && (
                  <>
                    {signals === null ? (
                      <div className="flex justify-center py-12"><Spinner className="text-gold" /></div>
                    ) : signals.length === 0 ? (
                      <div className="px-6 py-16 text-center text-[12.5px] text-inkmuted">
                        No recent buying signals detected yet across your open campaigns.
                      </div>
                    ) : (
                      signals.map((sig) => {
                        const url = safePublicUrl(sig.sourceUrl);
                        return (
                          <button
                            key={sig.id}
                            type="button"
                            data-active={selectedId === sig.prospectId ? "true" : undefined}
                            onClick={() => setSelectedId(sig.prospectId)}
                            className="md-qrow"
                          >
                            <span className="md-dot" data-tone={sig.severity === "high" ? "amber" : "cobalt"} aria-hidden="true" />
                            <span className="min-w-0">
                              <span className="md-qrow-title">
                                <span className="md-qrow-name">{sig.headline}</span>
                              </span>
                              <span className="md-qrow-why">
                                {[sig.prospect.name, sig.prospect.company].filter(Boolean).join(" · ")}
                                {url ? ` · ${hostOf(url)}` : ""}
                              </span>
                            </span>
                            <span className="rounded border border-line bg-bgbg px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-inkfaint">
                              {sig.type || "signal"}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </>
                )}

                {tab === "campaigns" && (
                  <div className="md-table-wrap">
                    <table className="md-table">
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
                        {campaignTableRows.map((c) => {
                          const rPct = pctOf(c.researched, c.prospectCount) ?? 0;
                          const cPct = pctOf(c.contacted, c.researched);
                          return (
                            <tr key={c.id} onClick={() => navigate(`#/app/campaigns/${c.id}`)}>
                              <td>
                                <span className="flex items-center gap-2 font-medium text-ink">
                                  <span className="ws-status-dot" data-status={c.status} aria-hidden="true" />
                                  <span className="truncate">{c.name}</span>
                                </span>
                                <span className="mt-1 flex items-center gap-2 pl-3.5 text-[10.5px] text-inkfaint">
                                  <span className="md-bar-track"><span className="md-bar-fill" style={{ width: `${rPct}%` }} /></span>
                                  <span className="font-mono">{rPct}%</span>
                                </span>
                              </td>
                              <td className="font-medium text-ink">{c.prospectCount}</td>
                              <td>{c.researched}</td>
                              <td>
                                {c.contacted}
                                {cPct !== null && (
                                  <span className={cn("ml-1.5 font-mono text-[10.5px]", cPct >= 25 ? "text-[var(--pos)]" : cPct < 10 ? "text-[var(--neg)]" : "text-inkfaint")}>
                                    {cPct}%
                                  </span>
                                )}
                              </td>
                              <td className={c.hot > 0 ? "font-medium text-[var(--heat)]" : "text-inkghost"}>{c.hot}</td>
                              <td className="font-medium text-ink">{Math.round(c.avgScore) || "—"}</td>
                            </tr>
                          );
                        })}
                        <tr className="is-total">
                          <td>Total ({campaignTableRows.length})</td>
                          <td>{campaignTotals.leads}</td>
                          <td>{campaignTotals.researched}</td>
                          <td>{campaignTotals.contacted}</td>
                          <td>{campaignTotals.hot}</td>
                          <td>{campaignTableRows.length ? Math.round(campaignTotals.scoreSum / campaignTableRows.length) : "—"}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Quiet keyboard-hint footer */}
              <footer className="hidden flex-none items-center justify-between border-t border-line bg-[#f9fafb] px-4 py-1.5 text-[11px] text-inkfaint sm:flex">
                <span>
                  <kbd className="rounded border border-line bg-white px-1 font-mono text-[9.5px]">j</kbd>{" "}
                  <kbd className="rounded border border-line bg-white px-1 font-mono text-[9.5px]">k</kbd> move ·{" "}
                  <kbd className="rounded border border-line bg-white px-1 font-mono text-[9.5px]">⌘K</kbd> jump
                </span>
                <button
                  type="button"
                  onClick={() => navigate("#/app/prospects")}
                  className="inline-flex items-center gap-0.5 font-medium text-inkmuted hover:text-ink"
                >
                  Open full table <ChevronRight className="size-3" />
                </button>
              </footer>
            </section>

            {/* RIGHT: Live Inline Prospect Brief & One-Click Execution */}
            <aside className="md-inspector" aria-label="Selected prospect brief">
              <QueueInspector
                prospectId={selectedId}
                campaignName={selectedCampaignName}
                navigate={navigate}
                onUpdated={handleProspectUpdated}
                onResearchComplete={() => {
                  void load();
                  onUsageChanged?.();
                }}
              />
            </aside>
          </div>

          {/* Quiet below-the-fold overview band: Funnel · Weekly cadence · Campaigns */}
          <div className="md-bottom-band">
            <section className="md-bottom-cell" aria-labelledby="mini-funnel-heading">
              <div className="flex items-center justify-between">
                <h2 id="mini-funnel-heading" className="mono-label">Conversion funnel</h2>
                <button type="button" onClick={() => navigate("#/app/insights")} className="text-[11px] font-medium text-inkfaint hover:text-ink">
                  Insights →
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                {(stats?.funnel ?? []).map((stage, i, arr) => {
                  const base = arr[0]?.value || 0;
                  const prev = i > 0 ? arr[i - 1].value : null;
                  const conv = prev && prev > 0 ? Math.round((stage.value / prev) * 100) : null;
                  const w = base > 0 ? Math.min((stage.value / base) * 100, 100) : 0;
                  return (
                    <div key={stage.stage} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.25rem] items-center gap-2.5 text-[12px]">
                      <span className="truncate text-inkmuted">{stage.stage}</span>
                      <div className="md-funnel-bar">
                        <span style={{ width: `${w}%`, opacity: 1 - i * 0.14 }} />
                      </div>
                      <span className="text-right font-mono text-[11.5px] tabular-nums text-ink">
                        {stage.value}
                        {conv !== null && <span className="ml-1 text-[10px] text-inkfaint">{conv}%</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="md-bottom-cell">
              {stats ? (
                <WeeklyActivity days={stats.weekly} />
              ) : (
                <p className="text-[12px] text-inkfaint">Weekly activity loads after research begins.</p>
              )}
            </section>

            <section className="md-bottom-cell" aria-labelledby="mini-campaigns-heading">
              <div className="flex items-center justify-between">
                <h2 id="mini-campaigns-heading" className="mono-label">Active campaigns</h2>
                <button type="button" onClick={() => navigate("#/app/campaigns")} className="text-[11px] font-medium text-inkfaint hover:text-ink">
                  All ({activeCampaigns.length}) →
                </button>
              </div>
              <ul className="mt-2.5 divide-y divide-line">
                {campaignTableRows.slice(0, 4).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`#/app/campaigns/${c.id}`)}
                      className="flex w-full items-center justify-between gap-2 py-2 text-left text-[12.5px] transition-colors hover:text-gold"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="ws-status-dot" data-status={c.status} aria-hidden="true" />
                        <span className="truncate font-medium text-ink">{c.name}</span>
                      </span>
                      <span className="flex-none font-mono text-[11px] tabular-nums text-inkfaint">
                        {c.researched}/{c.prospectCount}
                        {c.hot > 0 && <span className="ml-1.5 text-[var(--heat)]">{c.hot}h</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* First-run welcome                                                   */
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
    <section className="ws-welcome max-w-2xl" aria-labelledby="welcome-heading">
      <div className="flex items-start gap-3">
        <span className="grid size-8 flex-none place-items-center rounded-md border border-line bg-bgbg text-gold">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 id="welcome-heading" className="text-[16px] font-semibold tracking-tight text-ink">
            Start your first execution queue
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-inkmuted">
            Meridian finds decision-makers, verifies public buying signals, and writes call briefs you can work straight from this desk.
          </p>
        </div>
      </div>

      <div className="mt-3 divide-y divide-line">
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot" data-done="true">1</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Load sample data or create a campaign</p>
            <p className="mt-0.5 text-[12.5px] text-inkmuted">
              Sample workspace includes fictional prospects with full briefs — zero briefs charged.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" disabled={busy} onClick={onAddSample}>
                {busy ? "Adding sample…" : "Try sample workspace"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigate("#/app/new")}>
                <Plus className="h-3.5 w-3.5" /> New campaign
              </Button>
            </div>
          </div>
        </div>
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot" data-pending="true">2</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Describe your ICP</p>
            <p className="mt-0.5 text-[12.5px] text-inkmuted">Target roles, industries, company size, and regions.</p>
          </div>
        </div>
        <div className="ws-welcome-step">
          <span className="ws-welcome-dot" data-pending="true">3</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Work your queue with evidence-backed briefs</p>
            <p className="mt-0.5 text-[12.5px] text-inkmuted">
              Log call outcomes and schedule follow-ups inline without leaving Home.
              {briefLimit !== undefined ? ` Trial includes ${briefLimit} briefs.` : ""}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Insights — Pipeline funnel, score spread, weekly activity & usage   */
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
          <p className="mono-label">Analytics</p>
          <h1 className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-ink">Pipeline and usage</h1>
          <p className="mt-0.5 text-[13px] text-inkmuted">Funnel conversion, priority distribution, weekly cadence, and brief capacity.</p>
        </div>
        <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => navigate("#/app")}>
          Back to queue
        </Button>
      </header>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner className="text-gold" />
        </div>
      ) : failed || !stats ? (
        <div className="mt-6">
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="Insights could not load"
            description="Check your connection and try again."
            action={<Button size="sm" onClick={() => { setLoading(true); setFailed(false); setRetry((n) => n + 1); }}>Try again</Button>}
          />
        </div>
      ) : stats.researched === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="Insights unlock after your first researched lead"
            description="Research your first lead and this page fills in with conversion, score distribution, and weekly activity."
            action={<Button size="sm" onClick={() => navigate("#/app/prospects")}>Research a lead</Button>}
          />
          <GhostPreview variant="chart" />
        </div>
      ) : (
        <>
          <WorkspaceMetrics stats={stats} campaignLimit={plan?.campaigns} />

          {plan && (
            <div className="glass mt-4 p-4">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold capitalize text-ink">{plan.name} plan capacity</p>
                <button type="button" onClick={() => navigate("#/pricing")} className="text-[12px] font-medium text-inkfaint hover:text-ink">
                  Manage plan →
                </button>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <UsageBar
                  label="Briefs"
                  used={stats.briefsUsedThisMonth}
                  limit={stats.briefsLimit >= 999 ? 999 : stats.briefsLimit}
                  countLabel="this month"
                />
                <UsageBar label="Active campaigns" used={stats.campaigns} limit={plan.campaigns >= 999 ? 999 : plan.campaigns} />
                <UsageBar label="Avg fit score" used={stats.avgScore} limit={100} />
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            <div className="glass p-4">
              <p className="mono-label">Pipeline funnel</p>
              <div className="mt-3 space-y-2.5">
                {stats.funnel.map((f, i) => {
                  const total = stats.funnel[0]?.value || 0;
                  const prev = i === 0 ? null : stats.funnel[i - 1].value;
                  const conv = prev && prev > 0 ? Math.round((f.value / prev) * 100) : null;
                  const width = total > 0 ? Math.min((f.value / total) * 100, 100) : 0;
                  return (
                    <div key={f.stage}>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-inkmuted">{f.stage}</span>
                        <span className="font-mono text-[11px] tabular-nums text-ink">
                          {f.value}
                          {conv !== null && <span className="ml-1.5 text-inkfaint">{conv}%</span>}
                        </span>
                      </div>
                      <div className="md-funnel-bar mt-1.5">
                        <span style={{ width: `${width}%`, opacity: 1 - i * 0.14 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass p-4">
              <p className="mono-label">Score spread</p>
              <div className="mt-4 flex h-[120px] items-stretch gap-2">
                {stats.scoreDistribution.map((d) => {
                  const max = Math.max(...stats.scoreDistribution.map((x) => x.count), 1);
                  const pct = (d.count / max) * 100;
                  const isHot = d.bucket === "85-100";
                  return (
                    <div key={d.bucket} className="flex flex-1 flex-col items-center gap-1" title={`${d.label}: ${d.count}`}>
                      <span className={cn("font-mono text-[10px] tabular-nums", isHot && d.count > 0 ? "text-[var(--heat)]" : "text-inkfaint")}>{d.count || ""}</span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className={cn("w-full rounded-t transition-all", isHot ? "bg-[#d97706]/80" : "bg-ink/15")}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-inkfaint">{d.bucket}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass p-4">
              <WeeklyActivity days={stats.weekly} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
