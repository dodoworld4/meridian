"use client";

import { ChevronRight, RefreshCw } from "lucide-react";
import type { ProspectDto } from "@/lib/client-api";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { ScoreChip } from "./ui-bits";

type Call = Pick<ProspectDto, "id" | "name" | "title" | "company" | "score">;
type DueCall = Call & Pick<ProspectDto, "followUpAt">;
type RankedCall = Call & Pick<ProspectDto, "status" | "briefPending" | "recentSignal" | "outcome">;

/** Shape of /api/prospects/daily-calls — fetched by TodayView and passed down. */
export type CallQueue = { due: DueCall[]; ready: Call[]; pending: number };

/**
 * The ranked call list — the soul of the home page. Two sections:
 * commitments first (follow-ups due), then the best researched leads.
 * Rows lead with the why-now line (signal headline + source) because
 * "Know who to call. And why." is the product promise.
 */
export function TodayCalls({
  navigate,
  prospects,
  queue,
  queueError,
  onRefresh,
}: {
  navigate: (hash: string) => void;
  prospects: RankedCall[];
  queue: CallQueue | null;
  queueError: string;
  onRefresh: () => void;
}) {
  const due = queue?.due ?? [];
  const alreadyDue = new Set(due.map((row) => row.id));
  const ranked = new Map(prospects.map((row) => [row.id, row]));
  const ready = new Map((queue?.ready ?? []).map((row) => [row.id, row]));
  for (const row of prospects) {
    if (!ready.has(row.id) && !row.briefPending && row.outcome !== "not_a_fit" && ["researched", "contacted", "qualified"].includes(row.status)) ready.set(row.id, row);
  }

  const readyRows = Array.from(ready.values()).filter((row) => !alreadyDue.has(row.id)).slice(0, 8);
  const sections = [
    { title: "Follow-ups due", rows: due },
    { title: "Ready to contact", rows: readyRows },
  ];

  return (
    <section aria-labelledby="today-queue-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="today-queue-heading" className="text-xl font-semibold tracking-tight text-ink">Your outreach queue</h2>
          <p className="mt-1 text-sm text-inkmuted">Follow up on commitments, then work your ready briefs.</p>
        </div>
        <button type="button" aria-label="Refresh outreach queue" onClick={onRefresh}
          className="grid size-11 place-items-center rounded-xl border border-line bg-panel text-inkmuted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>
      </header>
      {queueError && <p role="alert" className="mt-3 text-sm text-destructive">{queueError}</p>}
      {!queue && !queueError && <p role="status" className="mt-3 text-sm text-inkmuted">Loading follow-ups…</p>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-panel">
        {sections.map(({ title, rows }) => (
          <section key={title} aria-label={title} className="border-t border-line first:border-t-0">
            <h3 className="border-b border-line bg-bg2 px-4 py-3 text-sm font-semibold text-ink sm:px-5">{title}</h3>
            {rows.length === 0 ? (
              <p className="px-4 py-4 text-sm text-inkmuted sm:px-5">
                {title === "Follow-ups due" ? (queue ? "No follow-ups due today." : "Scheduled follow-ups are unavailable.") : "No researched prospects are ready yet."}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((row) => {
                  const signal = ranked.get(row.id)?.recentSignal;
                  const source = safePublicUrl(signal?.url);
                  const scheduled = "followUpAt" in row && typeof row.followUpAt === "string" ? new Date(row.followUpAt) : null;
                  return (
                    <li key={row.id} className="desk-call-row" data-hot={row.score >= 85 ? "true" : "false"}>
                      <button type="button" onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(row.id)}&from=today`)}
                        className="group flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg2/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5">
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold text-ink">{row.name}</span>
                          <span className="block break-words text-sm text-inkmuted">{[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}</span>
                          <span className="mt-1 block break-words text-xs text-inkmuted">
                            {scheduled ? `Follow up ${scheduled.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` :
                              signal?.headline ? `${signal.headline}${source ? ` · ${hostOf(source)}` : ""}` : "Brief ready to review"}
                          </span>
                        </span>
                        <span aria-hidden="true" className="hidden shrink-0 text-[11px] font-medium text-gold2 opacity-0 transition-opacity group-hover:opacity-100 sm:block">
                          Open brief
                        </span>
                        <ScoreChip score={row.score} />
                        <ChevronRight className="size-4 shrink-0 text-gold2" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
      <button type="button" onClick={() => navigate("#/app/prospects")} className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-gold2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        {queue?.pending ? `${queue.pending} need research · View prospects` : "View all prospects"}
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </section>
  );
}
