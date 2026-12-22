"use client";
import { useEffect, useState } from "react";
import { CalendarClock, PhoneCall, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  return <section className="mt-7 rounded-3xl border border-line bg-panel p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2 text-gold"><PhoneCall className="size-4" /><h2 className="text-xl font-semibold text-ink">Today’s calls</h2></div>
        <p className="mt-1 text-sm text-inkmuted">Scheduled follow-ups and high priority prospects.</p></div>
      <Button variant="outline" size="sm" onClick={reload}><RefreshCw className="size-3.5" /> Refresh</Button>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {!queue && !error && <p className="mt-4 text-sm text-inkmuted">Loading calls…</p>}
    {queue && !rows.length && <p className="mt-4 text-sm text-inkmuted">No calls scheduled or high priority briefs ready yet.</p>}
    <div className="mt-4 divide-y divide-line">
      {rows.map(p => <button type="button" key={p.id} onClick={() => void open(p.id)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-ink/5 focus-visible:outline-2">
        <span><span className="block font-medium text-ink">{p.name}</span><span className="text-sm text-inkmuted">{[p.title,p.company].filter(Boolean).join(" · ")}</span></span>
        <span className="flex items-center gap-1 text-xs text-gold">{p.followUpAt ? <><CalendarClock className="size-3.5" />{new Date(p.followUpAt).toLocaleString()}</> : `Priority ${p.score}/100`}</span>
      </button>)}
    </div>
    {!!queue?.pending && <button className="mt-3 text-sm text-gold underline" onClick={() => navigate("#/app/prospects")}>{queue.pending} prospects need research</button>}
    <ProspectDrawer prospect={selected} onClose={() => setSelected(null)} researching={busy} trackingDisabled={!canEdit}
      onUpdate={update} onWatch={watched => { void update({ watched }).catch(() => setError("Could not update watchlist.")); }}
      onResearch={() => { if (!selected) return; setBusy(true); void api.researchProspect(selected.id).then(() => { setSelected(null); reload(); })
        .catch(() => setError("Could not start research.")).finally(() => setBusy(false)); }}
      onOutreachChanged={() => { if (selected) void open(selected.id); }} />
  </section>;
}
