"use client";

import { useEffect, useState } from "react";
import { CalendarClock, ChevronRight, FileSearch, Phone, RefreshCw } from "lucide-react";
import type { ProspectDto } from "@/lib/client-api";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { initialsOf, ScoreChip } from "./ui-bits";

type Call = Pick<ProspectDto, "id" | "name" | "title" | "company" | "score">;
type DueCall = Call & Pick<ProspectDto, "followUpAt">;
type RankedCall = Call & Pick<ProspectDto, "status" | "briefPending" | "recentSignal" | "outcome">;
type Queue = { due: DueCall[]; ready: Call[]; pending: number };

export function TodayCalls({ navigate, prospects }: { navigate: (hash: string) => void; prospects: RankedCall[] }) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<"all" | "due" | "ready">("all");
  useEffect(() => {
    const controller = new AbortController();
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    fetch("/api/prospects/daily-calls?end=" + encodeURIComponent(end.toISOString()), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load scheduled follow-ups.");
        return response.json() as Promise<Queue>;
      })
      .then(setQueue)
      .catch(() => { if (!controller.signal.aborted) setError("Could not load scheduled follow-ups."); });
    return () => controller.abort();
  }, [version]);

  const due = queue?.due ?? [];
  const alreadyDue = new Set(due.map((row) => row.id));
  const ranked = new Map(prospects.map((row) => [row.id, row]));
  const ready = new Map((queue?.ready ?? []).map((row) => [row.id, row]));
  for (const row of prospects) {
    if (!ready.has(row.id) && !row.briefPending && row.outcome !== "not_a_fit" && ["researched", "contacted", "qualified"].includes(row.status)) ready.set(row.id, row);
  }

  const readyRows = Array.from(ready.values()).filter((row) => !alreadyDue.has(row.id));
  const rows = [
    ...(filter !== "ready" ? due.map((row) => ({ ...row, next: "Follow up" as const })) : []),
    ...(filter !== "due" ? readyRows.map((row) => ({ ...row, followUpAt: null, next: "Review brief" as const })) : []),
  ];

  return (
    <section className="desk-work-queue min-w-0" aria-labelledby="today-queue-heading">
      <div className="desk-queue-totals">
        <div><CalendarClock className="size-4" aria-hidden="true" /><span>Follow-ups due</span><strong>{queue ? due.length : "—"}</strong></div>
        <div><Phone className="size-4" aria-hidden="true" /><span>Ready to contact</span><strong>{readyRows.length}</strong></div>
        <div><FileSearch className="size-4" aria-hidden="true" /><span>Need research</span><strong>{queue?.pending ?? "—"}</strong></div>
      </div>
      <div className="desk-queue-panel">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h2 id="today-queue-heading" className="text-base font-semibold tracking-tight text-ink">Your outreach queue</h2>
        <button type="button" aria-label="Refresh outreach queue" onClick={() => { setError(""); setVersion((value) => value + 1); }}
          className="grid size-11 place-items-center rounded-lg text-inkmuted hover:bg-bg2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring">
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div className="desk-queue-filters" role="group" aria-label="Outreach queue filter">
        {([["all", "All"], ["due", "Follow-ups"], ["ready", "Ready"]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>
      {error && <p role="alert" className="border-b border-line px-4 py-3 text-sm text-destructive">{error}</p>}
      {!queue && !error && <p role="status" className="border-b border-line px-4 py-3 text-sm text-inkmuted">Loading follow-ups…</p>}
      {rows.length === 0 ? (
        <p className="px-4 py-5 text-sm text-inkmuted">
          {filter === "due" ? (queue ? "No follow-ups due today." : "Follow-ups are unavailable.") : "No researched prospects are ready yet."}
        </p>
      ) : (
        <>
          <div aria-hidden="true" className="desk-queue-columns"><span>Prospect</span><span>Context</span><span>Fit</span><span>Next action</span><span /></div>
          <ul className="divide-y divide-line" aria-label="Outreach prospects">
            {rows.map((row) => {
              const signal = ranked.get(row.id)?.recentSignal;
              const source = safePublicUrl(signal?.url);
              const scheduled = row.followUpAt ? new Date(row.followUpAt) : null;
              return (
                <li key={row.id}>
                  <button type="button" onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(row.id)}&from=today`)}
                    className="desk-queue-row w-full text-left hover:bg-bg2/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    <span className="desk-queue-person">
                      <span className="desk-queue-avatar" aria-hidden="true">{initialsOf(row.name)}</span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-ink">{row.name}</span>
                        <span className="block break-words text-xs text-inkmuted">{[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}</span>
                      </span>
                    </span>
                    <span className="desk-queue-context break-words text-xs text-inkmuted">
                      {scheduled ? scheduled.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : signal?.headline || "Brief ready to review"}
                      {!scheduled && source && <span className="mt-1 block break-all text-xs text-inkmuted">{hostOf(source)}</span>}
                    </span>
                    <span className="desk-queue-score"><ScoreChip score={row.score} /></span>
                    <span className="desk-queue-next text-xs font-medium text-gold2">{row.next}</span>
                    <ChevronRight className="desk-queue-arrow size-4 text-gold2" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <button type="button" onClick={() => navigate("#/app/prospects")} className="inline-flex min-h-11 w-full items-center gap-1 border-t border-line px-4 text-sm font-semibold text-gold2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        View all prospects <ChevronRight className="size-4" aria-hidden="true" />
      </button>
      </div>
    </section>
  );
}
