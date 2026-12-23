"use client";

import { useEffect, useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import type { ProspectDto } from "@/lib/client-api";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { ScoreChip } from "./ui-bits";

type Call = Pick<ProspectDto, "id" | "name" | "title" | "company" | "score">;
type DueCall = Call & Pick<ProspectDto, "followUpAt">;
type RankedCall = Call & Pick<ProspectDto, "status" | "briefPending" | "recentSignal" | "outcome">;
type Queue = { due: DueCall[]; ready: Call[]; pending: number };

export function TodayCalls({ navigate, prospects }: { navigate: (hash: string) => void; prospects: RankedCall[] }) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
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

  const sections = [
    { title: "Follow-ups due", rows: due },
    { title: "Ready to contact", rows: Array.from(ready.values()).filter((row) => !alreadyDue.has(row.id)).slice(0, 6) },
  ];

  return (
    <section aria-labelledby="today-queue-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="today-queue-heading" className="text-xl font-semibold tracking-tight text-ink">Your outreach queue</h2>
          <p className="mt-1 text-sm text-inkmuted">Follow up on commitments, then work your ready briefs.</p>
        </div>
        <button type="button" aria-label="Refresh outreach queue" onClick={() => { setError(""); setVersion((value) => value + 1); }}
          className="grid size-11 place-items-center rounded-xl border border-line bg-panel text-inkmuted hover:text-ink focus-visible:outline-2 focus-visible:outline-ring">
          <RefreshCw className="size-4" aria-hidden="true" />
        </button>
      </header>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {!queue && !error && <p role="status" className="mt-3 text-sm text-inkmuted">Loading follow-ups…</p>}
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
                    <li key={row.id}>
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
