"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Bookmark, Search, UserRound } from "lucide-react";
import { api, type ProspectDto } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScoreChip, StatusBadge } from "@/components/meridian/app/ui-bits";
import ProspectDrawer from "@/components/meridian/app/prospect-drawer";

type Campaign = { id: string; name: string };
type Row = Pick<ProspectDto, "id" | "name" | "title" | "company" | "status" | "score" | "watchedAt"> & {
  sourceUrl: string | null;
  campaign: Campaign;
};
type Results = { prospects: Row[]; campaigns: Campaign[]; total: number; pageSize: number };
const selectClass = "h-9 rounded-md border border-line bg-bgbg px-3 text-sm text-ink";

function safeSource(value: string | null) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch { return null; }
}

export default function ProspectsWorkspace({ navigate }: { navigate: (hash: string) => void }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [campaign, setCampaign] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Results | null>(null);
  const [selected, setSelected] = useState<ProspectDto | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [researching, setResearching] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query, campaign, filter, page: String(page) });
    fetch("/api/prospects/workspace?" + params, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load your prospects.");
        return response.json() as Promise<Results>;
      })
      .then((results) => {
        if (!controller.signal.aborted) {
          setData(results);
          if (page > 1 && results.prospects.length === 0) setPage(page - 1);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError("Could not load your prospects. Try again."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, campaign, filter, page, refresh]);

  function search(event: FormEvent) {
    event.preventDefault();
    const next = input.trim();
    if (next === query && page === 1) return;
    setLoading(true);
    setError("");
    setPage(1);
    setQuery(next);
  }

  async function openProspect(id: string) {
    if (opening) return;
    setError("");
    setOpening(id);
    try {
      const result = await api.getProspect(id);
      setSelected(result.prospect);
    } catch { setError("Could not open this prospect."); }
    finally { setOpening(null); }
  }

  async function update(patch: { status?: string; watched?: boolean }) {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const { prospect } = await api.updateProspect(selected.id, patch);
      setSelected((current) => current?.id === prospect.id ? prospect : current);
      setRefresh((n) => n + 1);
    } catch { setError("Could not update this prospect."); }
    finally { setSaving(false); }
  }

  async function research(id: string) {
    if (researching) return;
    setResearching(id);
    setError("");
    try {
      const { prospect } = await api.researchProspect(id);
      setSelected(prospect);
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not research this prospect.");
    } finally { setResearching(null); }
  }

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 25)));

  return (
    <section className="mx-auto max-w-[1500px] p-5 sm:p-8 lg:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight text-ink">Prospects</h1>
          <p className="mt-2 max-w-xl text-sm text-inkmuted">Find people across campaigns, review their evidence, and update your pipeline.</p>
        </div>
        <Button variant="outline" onClick={() => navigate("#/app/campaigns")}>Campaigns <ArrowUpRight className="size-4" /></Button>
      </header>

      <div className="mt-7 overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <form className="flex w-full min-w-0 gap-2 md:w-auto md:flex-1" onSubmit={search}>
            <Input value={input} onChange={(event) => setInput(event.target.value)} maxLength={120}
              aria-label="Search prospects" placeholder="Name, role, or company" />
            <Button type="submit" variant="outline"><Search className="size-4" /> Search</Button>
          </form>
          <select aria-label="Campaign" className={selectClass} value={campaign} onChange={(event) => {
            setLoading(true); setError(""); setPage(1); setCampaign(event.target.value);
          }}>
            <option value="">All campaigns</option>
            {data?.campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select aria-label="Prospect filter" className={selectClass} value={filter} onChange={(event) => {
            setLoading(true); setError(""); setPage(1); setFilter(event.target.value);
          }}>
            <option value="all">All prospects</option>
            <option value="watchlist">Watchlist</option>
            <option value="needs-research">Needs research</option>
          </select>
        </div>
        {error && <p role="alert" className="px-4 pb-4 text-sm text-inkmuted">{error} <button className="underline" onClick={() => {
          setLoading(true); setError(""); setRefresh((n) => n + 1);
        }}>Refresh</button></p>}
        {loading ? <p role="status" className="border-t border-line p-6 text-sm text-inkmuted">Loading prospects…</p> :
          data && (data.prospects.length ? (
            <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-y border-line bg-bg2 text-xs text-inkmuted">
                  <tr>{["Prospect", "Company", "Campaign", "Score", "Status", "Evidence", "Research"].map((heading) => <th className="px-4 py-3 font-medium" key={heading}>{heading}</th>)}</tr>
                </thead>
                <tbody>
                  {data.prospects.map((row) => {
                    const source = safeSource(row.sourceUrl);
                    return <tr className="border-b border-line transition-colors last:border-0 hover:bg-goldsoft focus-within:bg-goldsoft" key={row.id}>
                      <td className="px-4 py-3">
                        <button onClick={() => void openProspect(row.id)} disabled={opening !== null} className="flex items-center gap-2 text-left font-medium text-ink hover:underline">
                          <UserRound className="size-4 text-gold" /> {row.name}{row.watchedAt && <Bookmark className="size-3 text-gold" />}
                        </button>
                        <p className="mt-1 text-xs text-inkmuted">{row.title || "Role unavailable"}</p>
                      </td>
                      <td className="px-4 py-3">{row.company || "—"}</td>
                      <td className="px-4 py-3"><button className="text-inkmuted hover:underline" onClick={() => navigate("#/app/campaigns/" + row.campaign.id)}>{row.campaign.name}</button></td>
                      <td className="px-4 py-3"><ScoreChip score={row.score} /></td>
                      <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                      <td className="px-4 py-3">{source ? <a href={source} target="_blank" rel="noreferrer" className="text-gold underline">Open source</a> : <span className="text-inkmuted">—</span>}</td>
                      <td className="px-4 py-3"><Button variant="outline" size="sm" disabled={researching !== null} onClick={() => void research(row.id)}>{researching === row.id ? "Researching…" : "Research"}</Button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line border-t border-line md:hidden">
              {data.prospects.map((row) => {
                const source = safeSource(row.sourceUrl);
                return <li key={row.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button onClick={() => void openProspect(row.id)} disabled={opening !== null}
                        className="text-left font-semibold text-ink hover:underline">{row.name}</button>
                      <p className="mt-1 text-sm text-inkmuted">{[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}</p>
                    </div>
                    <ScoreChip score={row.score} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <StatusBadge status={row.status} />
                    {row.watchedAt && <span className="flex items-center gap-1 text-gold"><Bookmark className="size-3" /> Watchlist</span>}
                    <button className="text-inkmuted underline" onClick={() => navigate("#/app/campaigns/" + row.campaign.id)}>{row.campaign.name}</button>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    {source && <a href={source} target="_blank" rel="noreferrer" className="text-gold underline">Open source</a>}
                    <Button variant="outline" size="sm" disabled={researching !== null} onClick={() => void research(row.id)}>{researching === row.id ? "Researching…" : "Research"}</Button>
                  </div>
                </li>;
              })}
            </ul>
            </>
          ) : (
            <div className="border-t border-line p-8">
              <p className="font-medium text-ink">{campaign || query || filter !== "all" ? "No matches for these filters" : "Your prospect list is empty"}</p>
              {!campaign && !query && filter === "all" && <Button className="mt-3" onClick={() => navigate("#/app/campaigns")}>Open campaigns</Button>}
            </div>
          ))}
        {data && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm text-inkmuted">
          <span>{data.total} {data.total === 1 ? "prospect" : "prospects"}</span>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" disabled={loading || page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous</Button>
            <span>Page {page} of {pages}</span>
            <Button variant="outline" size="sm" disabled={loading || page >= pages} onClick={() => { setLoading(true); setPage(page + 1); }}>Next</Button>
          </div>
        </footer>}
      </div>
      <ProspectDrawer prospect={selected} onClose={() => setSelected(null)}
        onStatus={(status) => void update({ status })} onWatch={(watched) => void update({ watched })} />
    </section>
  );
}
