"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { api, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import ProspectListPane, { type ProspectResults } from "@/components/meridian/app/prospect-list-pane";
import ProspectDetail from "@/components/meridian/app/prospect-detail";
import { cn } from "@/lib/utils";

const FILTERS: [string, string][] = [
  ["all", "Call list"],
  ["hot", "Hot leads"],
  ["watchlist", "Watchlist"],
  ["needs-research", "Needs research"],
  ["not-a-fit", "Not a fit"],
];

const DENSITIES: ["comfortable" | "compact", string][] = [
  ["comfortable", "Comfortable"],
  ["compact", "Compact"],
];

const wideLayout = "(min-width: 1024px)";

function subscribeToLayout(callback: () => void) {
  const media = window.matchMedia(wideLayout);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export default function ProspectsWorkspace({ navigate, initialProspectId }: { navigate: (hash: string) => void; initialProspectId?: string | null }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [campaign, setCampaign] = useState("");
  const [filter, setFilter] = useState("all");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProspectResults | null>(null);
  const [selected, setSelected] = useState<ProspectDto | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [researching, setResearching] = useState<string | null>(null);
  const [listError, setListError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const wide = useSyncExternalStore(subscribeToLayout, () => window.matchMedia(wideLayout).matches, () => false);
  const autoOpened = useRef(false);
  const openSeq = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!initialProspectId || autoOpened.current) return;
    autoOpened.current = true;
    void openProspect(initialProspectId);
  }, [initialProspectId]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query, campaign, filter, page: String(page) });
    fetch("/api/prospects/workspace?" + params, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load your prospects.");
        return response.json() as Promise<ProspectResults>;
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

  function clearFilters() {
    startListLoad();
    setQuery("");
    setInput("");
    setCampaign("");
    setFilter("all");
    setPage(1);
  }

  async function openProspect(id: string) {
    const seq = ++openSeq.current;
    setReviewError("");
    setOpening(id);
    if (!wide) setShowReview(true);
    setSelected((current) => (current?.id === id ? current : null));
    try {
      const result = await api.getProspect(id);
      if (seq === openSeq.current) setSelected(result.prospect);
    } catch {
      if (seq === openSeq.current) {
        setSelected(null);
        setReviewError("Could not open this prospect. Select it again to retry.");
      }
    } finally {
      if (seq === openSeq.current) setOpening(null);
    }
  }

  async function update(patch: ProspectPatch) {
    if (!selected || saving || researching) return;
    setSaving(true);
    setReviewError("");
    try {
      const { prospect } = await api.updateProspect(selected.id, patch);
      setSelected((current) => (current?.id === prospect.id ? prospect : current));
      setRefresh((n) => n + 1);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not update this prospect.");
      throw err;
    } finally {
      setSaving(false);
    }
  }

  async function research(id: string) {
    if (researching || saving) return;
    setResearching(id);
    setReviewError("");
    try {
      const { job, campaignId } = await api.researchProspect(id);
      for (;;) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const { job: current } = await api.researchStatus(campaignId);
        if (!current || current.id !== job.id || current.nextRunAt || !["queued", "running"].includes(current.status)) {
          if (current?.items?.[0]?.message) setReviewError(current.items[0].message);
          break;
        }
      }
      const { prospect } = await api.getProspect(id);
      setSelected((current) => (current?.id === prospect.id ? prospect : current));
      setRefresh((n) => n + 1);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not research this prospect.");
    } finally {
      setResearching(null);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (event.key === "/") {
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = data?.prospects ?? [];
    if (!rows.length) return;
    event.preventDefault();
    const currentId = opening ?? selected?.id ?? null;
    const currentIndex = rows.findIndex((row) => row.id === currentId);
    const nextIndex = event.key === "ArrowDown"
      ? (currentIndex < 0 ? 0 : Math.min(rows.length - 1, currentIndex + 1))
      : (currentIndex < 0 ? rows.length - 1 : Math.max(0, currentIndex - 1));
    const next = rows[nextIndex];
    if (!next || next.id === currentId) return;
    void openProspect(next.id);
    window.requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLButtonElement>(`[data-prospect-id="${next.id}"]`)?.focus();
    });
  }

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 25)));
  const selectedRow = data?.prospects.find((row) => row.id === selected?.id);
  const canEdit = selectedRow ? selectedRow.canEdit : true;
  const hasFilters = Boolean(campaign || query || filter !== "all");
  const researchSelected = () => { if (selected) void research(selected.id); };
  const watchSelected = () => { if (selected) void update({ watched: !selected.watchedAt }).catch(() => undefined); };

  const detail = (
    <ProspectDetail
      prospect={selected}
      loading={Boolean(opening)}
      researching={researching !== null}
      saving={saving}
      canEdit={canEdit}
      error={reviewError}
      onUpdate={update}
      onResearch={researchSelected}
      onWatch={watchSelected}
      onClose={wide ? undefined : () => { setShowReview(false); setSelected(null); }}
    />
  );

  return (
    <section
      onKeyDown={handleKeyDown}
      aria-label="Prospect workspace"
      className="workspace-enter mx-auto flex max-w-[1680px] flex-col px-4 py-5 sm:px-6 lg:h-[calc(100dvh_-_3rem)] lg:overflow-hidden xl:px-8"
    >
      <header className="flex flex-none flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">Prospects</h1>
          <p className="mt-0.5 max-w-xl text-sm text-inkmuted">Work the list, read the source-linked brief and act on it — without leaving the desk.</p>
        </div>
        <Button variant="outline" size="sm" className="h-9" onClick={() => navigate("#/app/campaigns")}>
          Campaigns <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Button>
      </header>

      <div className="mt-4 flex flex-none flex-col gap-2.5 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
        <div className="prospect-filters shrink-0 [&>button]:whitespace-nowrap" role="group" aria-label="Prospect filter">
          {FILTERS.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                if (key === filter) return;
                startListLoad();
                setPage(1);
                setFilter(key);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form className="flex min-w-0 basis-full items-center sm:flex-none sm:basis-auto" onSubmit={search} role="search">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-inkfaint" aria-hidden="true" />
              <Input
                ref={searchRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={120}
                aria-label="Search prospects"
                placeholder="Name, role or company"
                title="Search (press / to focus)"
                className="h-9 w-full bg-panel pl-8"
              />
              <button type="submit" className="sr-only">Search prospects</button>
            </div>
          </form>
          <select
            aria-label="Campaign"
            className="h-9 w-44 min-w-0 rounded-lg border border-line bg-panel px-2.5 text-sm text-ink sm:w-48"
            value={campaign}
            onChange={(event) => { startListLoad(); setPage(1); setCampaign(event.target.value); }}
          >
            <option value="">All campaigns</option>
            {data?.campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <div className="hidden items-center gap-0.5 rounded-lg bg-bg2 p-0.5 lg:flex" role="group" aria-label="List density">
            {DENSITIES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={density === key}
                onClick={() => setDensity(key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  density === key ? "bg-panel text-ink shadow-[0_1px_2px_rgba(24,24,27,0.08)]" : "text-inkmuted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:flex-row">
        <ProspectListPane
          data={data}
          loading={loading}
          error={listError}
          page={page}
          pages={pages}
          onPage={(next) => { startListLoad(); setPage(next); }}
          density={density}
          selectedId={selected?.id ?? null}
          opening={opening}
          onOpen={(id) => void openProspect(id)}
          onRetry={() => { startListLoad(); setRefresh((n) => n + 1); }}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
          navigate={navigate}
          listRef={listRef}
        />
        {wide && (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Prospect details">
            {detail}
          </div>
        )}
      </div>

      {!wide && (
        <Sheet open={showReview} onOpenChange={(open) => { setShowReview(open); if (!open) setSelected(null); }}>
          <SheetContent
            side="right"
            className="flex w-full flex-col gap-0 overflow-hidden border-line bg-panel p-0 [&>button]:hidden sm:max-w-2xl"
          >
            <SheetTitle className="sr-only">Prospect brief and outreach</SheetTitle>
            <SheetDescription className="sr-only">
              Source-linked brief, email draft, pipeline stage and contact details for the selected prospect
            </SheetDescription>
            {detail}
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}
