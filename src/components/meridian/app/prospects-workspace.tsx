"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowUpRight, Bookmark, ChevronRight, Search } from "lucide-react";
import { api, type ProspectDto } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ScoreChip, StatusBadge } from "@/components/meridian/app/ui-bits";
import ProspectReview from "@/components/meridian/app/prospect-review";
import { cn } from "@/lib/utils";

type Campaign = { id: string; name: string };
type Row = Pick<ProspectDto, "id" | "name" | "title" | "company" | "status" | "score" | "watchedAt"> & { campaign: Campaign };
type Results = { prospects: Row[]; campaigns: Campaign[]; total: number; pageSize: number };

const selectClass = "h-9 min-w-0 rounded-md border border-line bg-bgbg px-3 text-sm text-ink";
const wideLayout = "(min-width: 1024px)";

function subscribeToLayout(callback: () => void) {
  const media = window.matchMedia(wideLayout);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export default function ProspectsWorkspace({ navigate, initialId }: { initialId?: string | null; navigate: (hash: string) => void }) {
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
  const [showReview, setShowReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [researching, setResearching] = useState<string | null>(null);
  const [listError, setListError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const wide = useSyncExternalStore(subscribeToLayout, () => window.matchMedia(wideLayout).matches, () => false);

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
          if (page > 1 && results.prospects.length === 0) {
            setPage(Math.max(1, Math.ceil(results.total / results.pageSize)));
          }
        }
      })
      .catch(() => { if (!controller.signal.aborted) setListError("Could not load your prospects."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query, campaign, filter, page, refresh]);

  function startListLoad() {
    setListError("");
    setLoading(true);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    const next = input.trim();
    if (next === query && page === 1) return;
    startListLoad();
    setPage(1);
    setQuery(next);
  }

  useEffect(() => { if (initialId) void openProspect(initialId); }, [initialId]);

  async function openProspect(id: string) {
    if (opening) return;
    setReviewError("");
    setOpening(id);
    setShowReview(true);
    try {
      const result = await api.getProspect(id);
      setSelected(result.prospect);
    } catch {
      setSelected(null);
      setReviewError("Could not open this prospect. Select it again to retry.");
    } finally { setOpening(null); }
  }

  async function update(patch: { status?: string; watched?: boolean }) {
    if (!selected || saving || researching) return;
    setSaving(true);
    setReviewError("");
    try {
      const { prospect } = await api.updateProspect(selected.id, patch);
      setSelected((current) => current?.id === prospect.id ? prospect : current);
      setRefresh((n) => n + 1);
    } catch { setReviewError("Could not update this prospect."); }
    finally { setSaving(false); }
  }

  async function research(id: string) {
    if (researching || saving) return;
    setResearching(id);
    setReviewError("");
    try {
      const { campaignId, job } = await api.researchProspect(id);
      let current = job;
      for (let n=0;n<90 && ["queued","running"].includes(current.status);n++) {
        await new Promise(resolve=>setTimeout(resolve,2500));
        const result = await api.researchStatus(campaignId);
        if (!result.job || result.job.id!==job.id) break;
        current=result.job;
      }
      if (current.status==="failed" || current.status==="cancelled") throw Error(current.warning || "Research stopped.");
      if (["queued","running"].includes(current.status)) setReviewError("Research is still running. Check the campaign for progress.");
      const { prospect } = await api.getProspect(id);
      setSelected((current) => current?.id === prospect.id ? prospect : current);
      setRefresh((n) => n + 1);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not research this prospect.");
    } finally { setResearching(null); }
  }

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 25)));
  const review = (
    <>
      {reviewError && <p role="alert" className="border-b border-line px-5 py-3 text-sm text-destructive">{reviewError}</p>}
      <ProspectReview prospect={selected} loading={Boolean(opening)} researching={researching !== null} saving={saving || researching !== null}
        onResearch={() => { if (selected) void research(selected.id); }}
        onWatch={() => void update({ watched: !selected?.watchedAt })}
        onQualify={() => void update({ status: "qualified" })} />
    </>
  );

  return (
    <section className="workspace-enter mx-auto max-w-[1550px] p-4 sm:p-7 xl:p-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight text-ink">Prospects</h1>
          <p className="mt-2 max-w-xl text-sm text-inkmuted">Review who fits, why now, and what to say before you reach out.</p>
        </div>
        <Button variant="outline" onClick={() => navigate("#/app/campaigns")}>Campaigns <ArrowUpRight className="size-4" /></Button>
      </header>
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.9fr)] xl:gap-5">
        <div aria-busy={loading} className="workspace-panel min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap gap-3 border-b border-line p-4">
            <form className="flex w-full min-w-0 gap-2" onSubmit={search}>
              <Input value={input} onChange={(event) => setInput(event.target.value)} maxLength={120}
                aria-label="Search prospects" placeholder="Name, role, or company" />
              <Button type="submit" variant="outline"><Search className="size-4" /> Search</Button>
            </form>
            <select aria-label="Campaign" className={selectClass} value={campaign} onChange={(event) => {
              startListLoad(); setPage(1); setCampaign(event.target.value);
            }}>
              <option value="">All campaigns</option>
              {data?.campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <select aria-label="Prospect filter" className={selectClass} value={filter} onChange={(event) => {
              startListLoad(); setPage(1); setFilter(event.target.value);
            }}>
              <option value="all">All prospects</option>
              <option value="watchlist">Watchlist</option>
              <option value="needs-research">Needs research</option>
            </select>
          </div>
          {listError && <p role="alert" className="p-4 text-sm text-inkmuted">{listError} <button type="button" className="underline" onClick={() => {
            startListLoad(); setRefresh((n) => n + 1);
          }}>Refresh</button></p>}
          {loading ? <div className="p-5"><p role="status" className="text-sm text-inkmuted">Loading prospects…</p><div className="workspace-scan mt-3" aria-hidden="true" /></div> :
            data && (data.prospects.length ? (
              <ul aria-label="Prospect results" className="workspace-enter divide-y divide-line">
                {data.prospects.map((row) => (
                  <li key={row.id}>
                    <button type="button" disabled={Boolean(opening)} onClick={() => void openProspect(row.id)}
                      aria-current={wide && (opening ?? selected?.id) === row.id ? "true" : undefined}
                      className={cn("workspace-result flex w-full items-start justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-goldsoft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                        wide && (opening ?? selected?.id) === row.id && "bg-goldsoft shadow-[inset_2px_0_0_var(--gold)]")}>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 break-words text-sm font-semibold text-ink">{row.name}{row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}</span>
                        <span className="mt-1 block break-words text-xs leading-relaxed text-inkmuted">{[row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable"}</span>
                        <span className="mt-1 block break-words text-xs text-inkfaint">{row.campaign.name}</span>
                      </span>
                      <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        <ScoreChip score={row.score} />
                        <span className="hidden sm:inline"><StatusBadge status={row.status} /></span>
                        <ChevronRight className="size-4 text-inkfaint" aria-hidden />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-6">
                <p className="font-medium text-ink">{campaign || query || filter !== "all" ? "No matches for these filters" : "Your prospect list is empty"}</p>
                {!campaign && !query && filter === "all" && <Button className="mt-3" onClick={() => navigate("#/app/campaigns")}>Open campaigns</Button>}
              </div>
            ))}
          {data && <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-inkmuted">
            <span>{data.total} {data.total === 1 ? "prospect" : "prospects"}</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={loading || page <= 1} onClick={() => { startListLoad(); setPage(page - 1); }}>Previous</Button>
              <span>{page} / {pages}</span>
              <Button variant="outline" size="sm" disabled={loading || page >= pages} onClick={() => { startListLoad(); setPage(page + 1); }}>Next</Button>
            </div>
          </footer>}
        </div>

        {wide ? <aside aria-label="Prospect review" className="workspace-panel min-w-0 overflow-hidden rounded-xl border border-line bg-panel">{review}</aside> : (
          <Sheet open={showReview} onOpenChange={setShowReview}>
            <SheetContent side="right" className="w-full overflow-y-auto border-line bg-panel p-0 pt-7 sm:max-w-lg">
              <SheetTitle className="sr-only">Prospect review</SheetTitle>
              <SheetDescription className="sr-only">Fit, evidence, and email draft for the selected person</SheetDescription>
              {review}
            </SheetContent>
          </Sheet>
        )}
      </div>
    </section>
  );
}
