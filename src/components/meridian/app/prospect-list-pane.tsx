"use client";

import type { FormEvent, RefObject } from "react";
import { Bookmark, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProspectDto } from "@/lib/client-api";
import { ProspectSignal } from "./prospect-intelligence";
import { cn } from "@/lib/utils";

export type ProspectCampaign = { id: string; name: string };
export type ProspectRow = Pick<
  ProspectDto,
  "id" | "name" | "title" | "company" | "email" | "notes" | "status" | "briefPending" | "score" | "watchedAt" | "outcome" | "outcomeReason" | "recentSignal"
> & { campaign: ProspectCampaign; canEdit: boolean };
export type ProspectResults = { prospects: ProspectRow[]; campaigns: ProspectCampaign[]; total: number; pageSize: number };

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  researching: "Researching",
  researched: "Researched",
  contacted: "Contacted",
  qualified: "Qualified",
  archived: "Archived",
};

function ScoreMark({ score, compact }: { score: number; compact: boolean }) {
  const researched = score > 0;
  return (
    <span
      title={researched ? `Fit score ${score} of 100` : "Not researched yet"}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-lg border font-mono text-[11px] font-semibold tabular-nums",
        !compact && "mt-0.5",
        !researched
          ? "border-line bg-bg2 text-inkfaint"
          : score >= 85
            ? "border-goldline bg-goldsoft text-gold2"
            : score >= 65
              ? "border-line2 bg-panel text-ink"
              : "border-line bg-bg2 text-inkmuted",
      )}
    >
      {researched ? score : "—"}
      <span className="sr-only">fit score</span>
    </span>
  );
}

function Row({
  row,
  active,
  compact,
  disabled,
  onOpen,
}: {
  row: ProspectRow;
  active: boolean;
  compact: boolean;
  disabled: boolean;
  onOpen: (id: string) => void;
}) {
  const roleLine = [row.title, row.company].filter(Boolean).join(" · ") || "Role unavailable";
  const status = row.briefPending ? "Brief pending" : STATUS_LABELS[row.status] ?? row.status;

  return (
    <li>
      <button
        type="button"
        data-prospect-id={row.id}
        disabled={disabled}
        aria-current={active ? "true" : undefined}
        onClick={() => onOpen(row.id)}
        className={cn(
          "flex w-full items-start gap-2.5 px-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-70",
          compact ? "items-center py-2" : "py-2.5",
          active ? "bg-goldsoft shadow-[inset_2px_0_0_var(--gold)]" : "hover:bg-bg2",
        )}
      >
        <ScoreMark score={row.score} compact={compact} />
        {compact ? (
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
            <span className="flex min-w-0 max-w-[52%] shrink-0 items-center gap-1 text-[13px] font-semibold text-ink">
              <span className="truncate">{row.name}</span>
              {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
            </span>
            <span className="min-w-0 truncate text-xs text-inkmuted">{roleLine}</span>
          </span>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1 text-[13px] font-semibold text-ink">
              <span className="truncate">{row.name}</span>
              {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
            </span>
            <span className="mt-0.5 block break-words text-xs leading-relaxed text-inkmuted">{roleLine}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-inkfaint">
              <span className="max-w-full truncate">{row.campaign.name}</span>
              {status && status !== "New" && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={row.briefPending || row.status === "researching" ? "text-gold2" : undefined}>{status}</span>
                </>
              )}
            </span>
          </span>
        )}
        {row.briefPending && <span className="mt-1 size-1.5 shrink-0 animate-pulse rounded-full bg-gold" aria-hidden="true" />}
      </button>
      {!compact && row.recentSignal && (
        <div className="pb-2.5 pl-[3.25rem] pr-3">
          <ProspectSignal prospect={row} dense />
        </div>
      )}
    </li>
  );
}

type Props = {
  data: ProspectResults | null;
  loading: boolean;
  error: string;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  campaign: string;
  onCampaignChange: (value: string) => void;
  page: number;
  pages: number;
  onPage: (page: number) => void;
  density: "comfortable" | "compact";
  selectedId: string | null;
  opening: string | null;
  onOpen: (id: string) => void;
  onRetry: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  navigate: (hash: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  listRef: RefObject<HTMLUListElement | null>;
};

export default function ProspectListPane({
  data,
  loading,
  error,
  input,
  onInputChange,
  onSearch,
  campaign,
  onCampaignChange,
  page,
  pages,
  onPage,
  density,
  selectedId,
  opening,
  onOpen,
  onRetry,
  hasFilters,
  onClearFilters,
  navigate,
  searchRef,
  listRef,
}: Props) {
  const compact = density === "compact";

  return (
    <div className="workspace-panel flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-panel" aria-busy={loading}>
      <div className="flex-none space-y-2 border-b border-line p-3">
        <form className="flex min-w-0 gap-1.5" onSubmit={onSearch}>
          <Input
            ref={searchRef}
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            maxLength={120}
            aria-label="Search prospects"
            placeholder="Search name, role, or company"
            className="h-9"
          />
          <Button type="submit" variant="outline" className="h-9 w-9 shrink-0 px-0" aria-label="Search prospects" title="Search (press / to focus)">
            <Search className="size-4" aria-hidden="true" />
          </Button>
        </form>
        <select
          aria-label="Campaign"
          className="h-9 w-full min-w-0 rounded-md border border-line bg-bgbg px-2.5 text-sm text-ink"
          value={campaign}
          onChange={(event) => onCampaignChange(event.target.value)}
        >
          <option value="">All campaigns</option>
          {data?.campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>

      {error && (
        <p role="alert" className="border-b border-line px-3 py-2.5 text-sm text-inkmuted">
          {error}{" "}
          <button type="button" className="underline" onClick={onRetry}>Refresh</button>
        </p>
      )}

      <div className="desk-scroll min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4">
            <p role="status" className="text-sm text-inkmuted">Loading prospects…</p>
            <div className="workspace-scan mt-3" aria-hidden="true" />
          </div>
        ) : data && (data.prospects.length ? (
          <ul ref={listRef} aria-label="Prospect results" className="py-1">
            {data.prospects.map((row) => (
              <Row
                key={row.id}
                row={row}
                active={(opening ?? selectedId) === row.id}
                compact={compact}
                disabled={Boolean(opening) && opening !== row.id}
                onOpen={onOpen}
              />
            ))}
          </ul>
        ) : (
          <div className="p-5">
            {hasFilters ? (
              <div>
                <p className="font-medium text-ink">No matches for these filters</p>
                <p className="mt-1 text-sm text-inkmuted">Try a different search, campaign or filter.</p>
                <Button variant="outline" className="mt-3" onClick={onClearFilters}>Clear filters</Button>
              </div>
            ) : (
              <div>
                <p className="font-medium text-ink">Your prospect list is empty</p>
                <p className="mt-1 text-sm leading-relaxed text-inkmuted">Create a campaign and add prospects — the best calls to make will appear here with their briefs.</p>
                <Button className="mt-3" onClick={() => navigate("#/app/new")}>Create a campaign</Button>
              </div>
            )}
          </div>
        ))}
      </div>

      {data && (
        <footer className="flex flex-none flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2.5 text-xs text-inkmuted">
          <span className="font-mono text-[10.5px] text-inkfaint">
            {data.total} {data.total === 1 ? "prospect" : "prospects"} <span className="hidden xl:inline">· ↑ ↓ to move · / to search</span>
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={loading || page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
            <span className="font-mono text-[10.5px] tabular-nums">{page} / {pages}</span>
            <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={loading || page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
          </div>
        </footer>
      )}
    </div>
  );
}
