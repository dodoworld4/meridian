"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowUpRight, Search } from "lucide-react";
import { api, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const desktopQuery = "(min-width: 1024px)";
function subscribeToViewport(listener: () => void) {
  const desktop = window.matchMedia(desktopQuery);
  desktop.addEventListener("change", listener);
  return () => desktop.removeEventListener("change", listener);
}

export default function ProspectsWorkspace({ navigate, prospectId, fromToday }: { navigate: (hash: string) => void; prospectId: string | null; fromToday: boolean }) {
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
  const [painPoints, setPainPoints] = useState<string[]>([]);
  const [editable, setEditable] = useState(false);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [retryDetail, setRetryDetail] = useState(0);
  const [saving, setSaving] = useState(false);
  const [researching, setResearching] = useState<string | null>(null);
  const [listError, setListError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const listReturn = useRef<{ id: string; scroll: number } | null>(null);
  const desktop = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(desktopQuery).matches, () => false);
  const detailId = prospectId ?? (desktop && !loading ? data?.prospects[0]?.id ?? null : null);

  useEffect(() => {
    if (!detailId) return;
    let active = true;
    api.getProspect(detailId).then((result) => {
      if (!active) return;
      setSelected(result.prospect);
      setPainPoints(result.painPoints ?? []);
      setEditable(result.canEdit);
      setFailedId(null);
    }).catch(() => { if (active) setFailedId(detailId); });
    return () => { active = false; };
  }, [detailId, retryDetail]);

  useEffect(() => {
    if (prospectId) {
      if (window.matchMedia("(max-width: 1023px)").matches) backRef.current?.focus({ preventScroll: true });
      return;
    }
    const previous = listReturn.current;
    if (!previous) return;
    listReturn.current = null;
    window.scrollTo({ top: previous.scroll });
    listRef.current?.querySelector<HTMLButtonElement>(`[data-prospect-id="${previous.id}"]`)?.focus({ preventScroll: true });
  }, [prospectId]);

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

  function openProspect(id: string) {
    if (id === prospectId) return;
    if (!prospectId) listReturn.current = { id, scroll: window.scrollY };
    setReviewError("");
    if (id !== detailId) {
      setFailedId(null);
      setSelected(null);
    }
    navigate(`#/app/prospects?open=${encodeURIComponent(id)}`);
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
      const result = await api.getProspect(id);
      setSelected(result.prospect);
      setPainPoints(result.painPoints ?? []);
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
    if (!rows.length || target?.closest("[data-prospect-detail]") || !window.matchMedia("(min-width: 1024px)").matches) return;
    event.preventDefault();
    const currentId = detailId;
    const currentIndex = rows.findIndex((row) => row.id === currentId);
    const nextIndex = event.key === "ArrowDown"
      ? (currentIndex < 0 ? 0 : Math.min(rows.length - 1, currentIndex + 1))
      : (currentIndex < 0 ? rows.length - 1 : Math.max(0, currentIndex - 1));
    const next = rows[nextIndex];
    if (!next || next.id === currentId) return;
    openProspect(next.id);
    window.requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLButtonElement>(`[data-prospect-id="${next.id}"]`)?.focus();
    });
  }

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 25)));
  const active = selected?.id === detailId ? selected : null;
  const failed = Boolean(detailId && failedId === detailId);
  const opening = detailId && !active && !failed ? detailId : null;
  const hasFilters = Boolean(campaign || query || filter !== "all");
  const researchSelected = () => { if (selected) void research(selected.id); };
  const watchSelected = () => { if (selected) void update({ watched: !selected.watchedAt }).catch(() => undefined); };

  const detail = (
    <ProspectDetail
      key={detailId ?? "empty"}
      prospect={active}
      loading={Boolean(opening)}
      researching={researching !== null}
      saving={saving}
      canEdit={editable}
      error={reviewError}
      painPoints={painPoints}
      onUpdate={update}
      onResearch={researchSelected}
      onWatch={watchSelected}
    />
  );

  return (
    <section
      onKeyDown={handleKeyDown}
      aria-label="Prospect workspace"
      className={cn("workspace-enter mx-auto flex max-w-[1680px] flex-col lg:h-[calc(100dvh_-_3.75rem)] lg:overflow-hidden lg:px-5 lg:py-2.5 xl:px-6", !prospectId && "px-4 py-4 sm:px-6")}
    >
      <header className={cn("flex flex-none flex-wrap items-center justify-between gap-3 rounded-[18px] border border-line bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,17,23,0.04)]", prospectId && "max-lg:hidden")}>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="mono-label">Outbound dialer</p>
            <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.03em] text-ink">Prospects</h1>
          </div>
          <span className="nk-chip" data-tone="mint">
            <span className="nk-live-dot !h-1.5 !w-1.5" aria-hidden="true" />
            Queue active
          </span>
        </div>
        <Button variant="outline" size="sm" className="h-9 rounded-full border-line2 bg-panel px-4 text-xs font-semibold hover:bg-bgbg" onClick={() => navigate("#/app/campaigns")}>
          Campaigns <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Button>
      </header>

      <div className={cn("mt-4 flex flex-none flex-col gap-2.5 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between", prospectId && "max-lg:hidden")}>
        <div className="prospect-filters min-w-0 max-w-full shrink-0 overflow-x-auto [&>button]:min-h-10 [&>button]:whitespace-nowrap" role="group" aria-label="Prospect filter">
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

      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-panel lg:mt-3 lg:flex-row lg:overflow-hidden lg:rounded-2xl lg:border lg:border-line", !prospectId && "mt-3 rounded-2xl border border-line")}>
        <div className={cn("flex min-h-0 min-w-0 flex-col lg:w-[330px] lg:flex-none xl:w-[360px]", prospectId && "max-lg:hidden")}>
        <ProspectListPane
          data={data}
          loading={loading}
          error={listError}
          page={page}
          pages={pages}
          onPage={(next) => { startListLoad(); setPage(next); }}
          density={density}
          selectedId={detailId}
          opening={opening}
          onOpen={openProspect}
          onRetry={() => { startListLoad(); setRefresh((n) => n + 1); }}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
          navigate={navigate}
          listRef={listRef}
        />
        </div>
        <div data-prospect-detail className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !prospectId && "max-lg:hidden")} aria-label="Prospect details">
          {prospectId && (
            <div className={cn("border-b border-line px-3 pt-[env(safe-area-inset-top)] sm:px-5 lg:pt-0", !fromToday && "lg:hidden")}>
              <Button ref={backRef} variant="ghost" className="min-h-11 gap-2 text-ink" onClick={() => navigate(fromToday ? "#/app" : "#/app/prospects")}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                {fromToday ? "Back to Today" : "Back to prospects"}
              </Button>
            </div>
          )}
          {failed ? (
            <div role="alert" className="p-5 text-sm">
              <p>Could not open this prospect.</p>
              <Button className="mt-2" variant="outline" onClick={() => { setFailedId(null); setRetryDetail((attempt) => attempt + 1); }}>Try again</Button>
            </div>
          ) : detail}
        </div>
      </div>
    </section>
  );
}
