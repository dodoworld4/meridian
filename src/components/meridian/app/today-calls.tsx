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

/**
 * The Home call list: follow-ups due first, then ranked ready briefs.
 * Row click opens the prospect drawer (brief, evidence, drafts).
 */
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
  const totalRows = due.length + sections[1].rows.length;

  return (
    <section aria-labelledby="today-queue-heading" className="ws-card">
      <header className="ws-card-head">
        <div>
          <h2 id="today-queue-heading" className="inline-flex items-center gap-2 ws-section-title">
            Call queue
            {totalRows > 0 && (
              <span className="nk-chip !py-[2px] !px-2 !text-[9.5px]" data-tone="mint">
                <span className="nk-live-dot !h-1.5 !w-1.5" aria-hidden="true" />
                {totalRows} ready
              </span>
            )}
          </h2>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-inkfaint">
            / Commitments &amp; ranked briefs
          </p>
        </div>
        <button type="button" aria-label="Refresh outreach queue" onClick={() => { setError(""); setVersion((value) => value + 1); }}
          className="grid size-8 place-items-center rounded-full border border-line bg-bgbg text-inkmuted transition-colors hover:border-line2 hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-ring">
          <RefreshCw className="size-3.5" aria-hidden="true" />
        </button>
      </header>
      {error && <p role="alert" className="border-b border-line px-4 py-2.5 text-sm text-destructive">{error}</p>}
      {!queue && !error && <p role="status" className="px-4 py-6 text-sm text-inkmuted">Loading follow-ups…</p>}

      <div>
        {queue && totalRows === 0 ? (
          <div className="px-5 py-9 text-center">
            <p className="text-sm font-semibold text-ink">Nothing to call right now.</p>
            <p className="mt-1 text-xs text-inkmuted">Researched leads appear here the moment their briefs are ready.</p>
            <button type="button" onClick={() => navigate("#/app/prospects")}
              className="mt-3 inline-flex h-8 items-center gap-1 rounded-lg border border-line2 bg-panel px-3 text-xs font-semibold text-gold2 hover:bg-goldsoft focus-visible:outline-2 focus-visible:outline-ring">
              {queue.pending ? `${queue.pending} lead${queue.pending === 1 ? "" : "s"} need research · View prospects` : "View all prospects"}
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          sections.map(({ title, rows }) => rows.length === 0 ? null : (
            <section key={title} aria-label={title} className="border-t border-line first:border-t-0">
              <h3 className="border-b border-line bg-[#f6f7fc] px-4 py-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-inkfaint sm:px-5">/ {title}</h3>
              <ul className="divide-y divide-line">
                {rows.map((row, index) => {
                  const signal = ranked.get(row.id)?.recentSignal;
                  const source = safePublicUrl(signal?.url);
                  const scheduled = "followUpAt" in row && typeof row.followUpAt === "string" ? new Date(row.followUpAt) : null;
                  const hot = row.score >= 85;
                  return (
                    <li key={row.id}>
                      <button type="button" onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(row.id)}&from=today`)}
                        className="ws-row group focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                        <span className="ws-rank" data-hot={hot ? "true" : "false"}>{index + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="ws-row-title">{row.name}</span>
                          <span className="ws-row-meta">{[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}</span>
                          <span className="ws-row-signal">
                            {signal?.headline ? `${signal.headline}${source ? ` · ${hostOf(source)}` : ""}` :
                              scheduled ? "Follow-up scheduled" : "Brief ready to review"}
                          </span>
                        </span>
                        <span className="ws-call-side">
                          {scheduled && (
                            <span className="ws-call-when">
                              {scheduled.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                            </span>
                          )}
                          <ScoreChip score={row.score} />
                          <ChevronRight className="size-4 shrink-0 text-inkghost transition-all group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
      {totalRows > 0 && (
        <footer className="border-t border-line bg-[#f6f7fc] px-4 py-2.5 sm:px-5">
          <button type="button" onClick={() => navigate("#/app/prospects")} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink border border-line hover:border-line2 focus-visible:outline-2 focus-visible:outline-ring">
            {queue?.pending ? `${queue.pending} need research · View all prospects` : "View all prospects"}
            <ChevronRight className="size-3.5 text-[var(--orchid-deep)]" aria-hidden="true" />
          </button>
        </footer>
      )}
    </section>
  );
}
