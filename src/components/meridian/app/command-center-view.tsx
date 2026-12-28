"use client";

import { useEffect, useState } from "react";
import {
  Target,
  Building2,
  CheckCircle2,
  Flame,
  Send,
  MessageSquare,
  CalendarDays,
  Wallet,
  Sparkles,
  BrainCircuit,
  HeartPulse,
  Mic,
  ShieldQuestion,
  Hourglass,
  X,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, StatCard, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type CommandCenterDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

/* Funnel arrives as an additive field on the Command Center payload — typed locally so client-api.ts stays untouched */
type FunnelStage = { stage: string; label: string; value: number };

export default function CommandCenterView({ navigate }: { navigate: (hash: string) => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<Omit<CommandCenterDto, "recommendation"> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [recommendation, setRecommendation] = useState<CommandCenterDto["recommendation"] | null>(null);
  const [recDismissed, setRecDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    api.getCommandSummary()
      .then((summary) => {
        if (!alive) return;
        setData(summary);
        const { prospects, meetings, replies } = summary.totals;
        if (prospects || meetings || replies) {
          void api.getCommandRecommendation()
            .then(({ recommendation }) => { if (alive) setRecommendation(recommendation); })
            .catch(() => undefined);
        }
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [attempt]);

  if (failed) {
    return (
      <div className="space-y-3 p-8">
        <p role="alert">Command Center couldn’t load.</p>
        <Button onClick={() => { setFailed(false); setAttempt((value) => value + 1); }}>Try again</Button>
      </div>
    );
  }

  if (data === null) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const t = data.totals;
  const hasAnyData = t.prospects > 0 || t.meetings > 0 || t.replies > 0;
  const maxSegment = Math.max(...data.segments.map((s) => s.total), 1);
  const funnel = (data as CommandCenterDto & { funnel?: FunnelStage[] }).funnel ?? [];

  return (
    <div className="desk-page">
      <div className="desk-page-header">
        <div>
          <p className="mono-label">Org-wide intelligence</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.025em] text-ink">Command Center</h1>
          <p className="mt-1 text-sm text-inkmuted">Every campaign, reply and meeting in one picture — with AI telling you where to push this week.</p>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="mt-8">
          <EmptyState
            icon={<BrainCircuit className="h-5 w-5" />}
            title="Nothing to command yet"
            description="Start in Campaigns: add leads, run research, review their briefs and prepare email drafts. Demo sending simulates replies; it does not deliver real emails."
            action={
              <Button onClick={() => navigate("#/app/campaigns")}>
                <Target className="h-4 w-4" /> Go to campaigns
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* KPI tiles */}
          <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Campaigns" value={t.campaigns} sub={`${t.prospects} prospects total`} icon={<Target className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard label="Researched" value={t.researched} sub="AI briefs generated" icon={<CheckCircle2 className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard label="Hot leads" value={t.hot} accent sub="call these first" icon={<Flame className="h-3.5 w-3.5 text-[var(--heat)]" />} />
            <StatCard label="Pipeline estimate" value={data.pipeline.label} sub={data.pipeline.basis} icon={<Wallet className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard label="Outreach sent" value={t.outreach.sent ?? 0} sub={`${t.outreach.pending ?? 0} pending approval`} icon={<Send className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard label="Replies" value={t.replies} sub={`${t.repliesByIntent.high_intent ?? 0} high intent`} icon={<MessageSquare className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard label="Meetings" value={t.meetings} sub="logged + summarized" icon={<CalendarDays className="h-3.5 w-3.5 text-inkfaint" />} />
            <StatCard
              label="In nurture"
              value={(t.outreach.nurture ?? 0) + (t.repliesByIntent.not_now ?? 0)}
              sub="parked, revisit later"
              icon={<Hourglass className="h-3.5 w-3.5 text-inkfaint" />}
            />
          </div>

          {/* Outbound funnel */}
          <div className="glass mt-6 rounded-xl p-5">
            <p className="mono-label text-[9px]">OUTBOUND FUNNEL</p>
            <p className="mt-2 font-semibold tracking-tight text-ink">From researched lead to booked meeting</p>
            <p className="mt-1 text-xs text-inkfaint">Across every campaign — last 90 days of activity.</p>
            {funnel.length === 0 || (funnel[0]?.value ?? 0) === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Target className="h-5 w-5" />}
                  title="Research leads first"
                  description="Research leads in a campaign, then prepare drafts. Demo outreach activity here is simulated, not confirmed email delivery."
                />
              </div>
            ) : (
              <div className="mt-5">
                {funnel.map((s, i) => {
                  const prev = i > 0 ? funnel[i - 1] : null;
                  const top = Math.max(funnel[0]?.value ?? 0, 1);
                  const width = s.value > 0 ? Math.max((s.value / top) * 100, 4) : 0;
                  const stepPct = prev && prev.value > 0 ? Math.round((s.value / prev.value) * 100) : null;
                  return (
                    <div key={s.stage} className={cn(i > 0 && "mt-2.5")}>
                      {prev && stepPct !== null && <p className="mb-1.5 font-mono text-[10px] tabular-nums text-inkfaint">→ {stepPct}%</p>}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-inkmuted">{s.label}</span>
                        <span className="font-mono text-sm tabular-nums text-ink">{s.value}</span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/10">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${width}%`, background: "var(--gold)" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-3 text-[10px] text-inkfaint">Step % is the conversion between adjacent stages.</p>
          </div>

          {/* AI recommendation */}
          {recommendation && !recDismissed && (
            <div className="glass mt-6 rounded-xl border-goldline p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="mono-label flex items-center gap-2 text-[9px]">
                    <Sparkles className="h-3 w-3 text-gold" /> AI RECOMMENDATION · THIS WEEK
                  </p>
                  <p className="mt-2.5 font-semibold tracking-tight text-ink">{recommendation.headline}</p>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-inkmuted">{recommendation.body}</p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss recommendation"
                  onClick={() => setRecDismissed(true)}
                  className="rounded-md p-1.5 text-inkfaint transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => toast({ title: "Allocation updated — demo", description: "Budget simulation only — no real allocation was changed." })}
                >
                  <TrendingUp className="h-3.5 w-3.5" /> Apply +20%
                </Button>
                <Button size="sm" variant="ghost" className="text-inkmuted" onClick={() => setRecDismissed(true)}>
                  Dismiss
                </Button>
                <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">applies +20% effort to the recommended motion</span>
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {/* Segments */}
            <div className="glass rounded-xl p-5">
              <p className="mono-label text-[9px]">TOP SEGMENTS BY INDUSTRY</p>
              <div className="mt-4 space-y-4">
                {data.segments.length === 0 && <p className="text-xs text-inkfaint">No prospects with an industry yet.</p>}
                {data.segments.map((s) => (
                  <div key={s.industry}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate text-inkmuted">{s.industry}</span>
                      <span className="flex-none font-mono tabular-nums text-inkfaint">
                        {s.researched}/{s.total} · <span className="text-gold">{s.conversion}%</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-gold/70 transition-all" style={{ width: `${Math.max((s.total / maxSegment) * 100, 4)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-inkfaint">Conversion = researched / total in the segment.</p>
            </div>

            {/* Outreach by status */}
            <div className="glass rounded-xl p-5">
              <p className="mono-label text-[9px]">OUTREACH BY STATUS</p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {(["pending", "approved", "sent", "replied", "meeting", "nurture"] as const).map((s) => (
                  <div key={s} className="rounded-lg border border-line bg-ink/[0.03] px-3 py-2.5">
                    <p className="font-mono text-lg font-medium tabular-nums">{t.outreach[s] ?? 0}</p>
                    <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-inkfaint">{s}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-inkfaint">Clear the approval queue before sourcing more leads.</p>
            </div>
          </div>

          {/* Sales Memory */}
          <div className="glass mt-6 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label text-[9px]">SALES MEMORY · LEARNED FROM YOUR MEETINGS</p>
              <Badge variant="outline" className="border-line font-mono text-[9px] uppercase tracking-widest text-inkfaint">
                {data.memory.meetingCount} meeting{data.memory.meetingCount === 1 ? "" : "s"} analyzed
              </Badge>
            </div>
            {data.memory.meetingCount === 0 ? (
              <p className="mt-4 text-sm text-inkmuted">
                Log meetings in a campaign and Meridian starts building memory here: recurring pains, working messages, common objections and where deals stall.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <MemoryBlock
                  icon={<HeartPulse className="h-3.5 w-3.5 text-gold" />}
                  label="WHAT BUYERS CARE ABOUT"
                  items={data.memory.painPoints}
                  empty="No pain points captured yet."
                />
                <MemoryBlock
                  icon={<Mic className="h-3.5 w-3.5 text-gold" />}
                  label="WHICH MESSAGES RESONATE"
                  items={data.memory.resonate}
                  empty="Simulate or collect replies to see what resonates."
                />
                <MemoryBlock
                  icon={<ShieldQuestion className="h-3.5 w-3.5 text-gold" />}
                  label="WHICH OBJECTIONS APPEAR"
                  items={data.memory.objections}
                  empty="No objections recorded yet."
                />
                <MemoryBlock
                  icon={<Hourglass className="h-3.5 w-3.5 text-gold" />}
                  label="WHERE DEALS STALL"
                  items={data.memory.stalling}
                  empty="No stalls detected yet."
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function MemoryBlock({ icon, label, items, empty }: { icon: React.ReactNode; label: string; items: string[]; empty: string }) {
  return (
    <div className="rounded-lg border border-line bg-ink/[0.03] p-4">
      <p className="mono-label flex items-center gap-2 text-[9px]">
        {icon} {label}
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-inkfaint">{empty}</p>
      ) : (
        <ul className="mt-2.5 space-y-1.5">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-inkmuted">
              <span className={cn("mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-goldline")} />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
