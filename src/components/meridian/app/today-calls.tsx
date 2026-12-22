"use client";
import { useEffect, useState } from "react";
import { CalendarClock, ChevronRight, PhoneCall, RefreshCw } from "lucide-react";
import { api, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import ProspectDrawer from "./prospect-drawer";

type Call = Pick<ProspectDto, "id" | "name" | "title" | "company" | "score" | "campaignId" | "followUpAt">;
type Queue = { due: Call[]; ready: Call[]; pending: number };

export function TodayCalls({ navigate, canEdit }: { navigate: (hash: string) => void; canEdit: boolean }) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<ProspectDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const end = new Date(); end.setHours(23, 59, 59, 999);
    fetch("/api/prospects/daily-calls?end=" + encodeURIComponent(end.toISOString()), { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error(); return r.json() as Promise<Queue>; })
      .then(setQueue).catch(() => { if (!controller.signal.aborted) setError("Could not load today’s calls."); });
    return () => controller.abort();
  }, [version]);
  function reload() { setError(""); setVersion(v => v + 1); }
  async function open(id: string) {
    try { setSelected((await api.getProspect(id)).prospect); }
    catch { setError("Could not open this prospect."); }
  }
  async function update(patch: ProspectPatch) {
    if (!selected) return;
    const { prospect } = await api.updateProspect(selected.id, patch);
    setSelected(prospect); reload();
  }
  const rows = [...(queue?.due || []), ...(queue?.ready || [])].slice(0, 6);
  return (
    <section className="desk-panel p-5" aria-labelledby="today-calls-heading">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="today-calls-heading" className="flex items-center gap-2 text-[13px] font-semibold tracking-tight text-ink">
            <span className="grid size-6 flex-none place-items-center rounded-full border border-goldline bg-goldsoft text-gold" aria-hidden="true">
              <PhoneCall className="size-3" />
            </span>
            Today&apos;s calls
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-inkmuted">Scheduled follow-ups and high priority leads.</p>
        </div>
        <button
          type="button"
          onClick={reload}
          aria-label="Refresh today's calls"
          title="Refresh"
          className="grid size-8 flex-none place-items-center rounded-lg border border-line text-inkfaint transition-colors hover:bg-bg2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg border border-line bg-bg2/60 px-3 py-2 text-xs text-destructive">{error}</p>}
      {!queue && !error && <p className="mt-4 text-sm text-inkmuted">Loading calls…</p>}
      {queue && !rows.length && <p className="mt-3 text-sm leading-relaxed text-inkmuted">No calls scheduled or high priority briefs ready yet.</p>}
      {rows.length > 0 && (
        <div className="mt-3 -mx-2 divide-y divide-line/80">
          {rows.map(p => (
            <button
              type="button"
              key={p.id}
              onClick={() => void open(p.id)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-bg2/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                <span className="block truncate text-xs text-inkmuted">{[p.title, p.company].filter(Boolean).join(" · ") || "Role unavailable"}</span>
              </span>
              <span className="flex flex-none items-center gap-1 font-mono text-[10px] text-gold">
                {p.followUpAt
                  ? <><CalendarClock className="size-3" aria-hidden="true" />{new Date(p.followUpAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</>
                  : `P${p.score}`}
              </span>
            </button>
          ))}
        </div>
      )}
      {!!queue?.pending && (
        <button
          type="button"
          className="mt-3 inline-flex items-center gap-1 rounded text-xs font-medium text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => navigate("#/app/prospects")}
        >
          {queue.pending} prospects need research <ChevronRight className="size-3" aria-hidden="true" />
        </button>
      )}
      <ProspectDrawer prospect={selected} onClose={() => setSelected(null)} researching={busy} trackingDisabled={!canEdit}
        onUpdate={update} onWatch={watched => { void update({ watched }).catch(() => setError("Could not update watchlist.")); }}
        onResearch={() => { if (!selected) return; setBusy(true); void api.researchProspect(selected.id).then(() => { setSelected(null); reload(); })
          .catch(() => setError("Could not start research.")).finally(() => setBusy(false)); }}
        onOutreachChanged={() => { if (selected) void open(selected.id); }} />
    </section>
  );
}
