"use client";

import type { RefObject } from "react";
import { Bookmark, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProspectDto } from "@/lib/client-api";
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
  meeting: "Meeting booked",
  archived: "Archived",
};

function ScoreMark({ score }: { score: number }) {
  const researched = score > 0;
  return (
    <span
      title={researched ? `Fit score ${score} of 100` : "Not researched yet"}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg border font-mono text-[11px] font-semibold tabular-nums",
        !researched
          ? "border-line bg-bg2 text-inkfaint"
          : score >= 85
            ? "border-[var(--heat-line)] bg-[var(--heat-soft)] text-[var(--heat)]"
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
        aria-label={`${row.name}, ${roleLine}, ${status}`}
        onClick={() => onOpen(row.id)}
        className={cn(
          "group relative flex w-full items-start gap-3 px-4 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-70",
          compact ? "items-center py-2" : "py-3",
          active ? "bg-goldsoft/70" : "hover:bg-bg2/60",
        )}
      >
        {active && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-gold" />}
        <ScoreMark score={row.score} />
        {compact ? (
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
            <span className="flex min-w-0 max-w-[52%] shrink-0 items-center gap-1 text-[13px] font-semibold text-ink">
              <span className="[overflow-wrap:anywhere] whitespace-normal">{row.name}</span>
              {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere] whitespace-normal text-xs text-inkmuted">{roleLine}</span>
          </span>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="[overflow-wrap:anywhere] whitespace-normal text-sm font-semibold leading-snug text-ink">{row.name}</span>
              {row.watchedAt && <Bookmark className="size-3 shrink-0 text-gold" aria-label="In watchlist" />}
              {row.briefPending && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-gold" aria-hidden="true" />}
            </span>
            <span className="mt-0.5 block [overflow-wrap:anywhere] whitespace-normal text-xs text-inkmuted">{roleLine}</span>
            <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-inkfaint">
              <span className="min-w-0 [overflow-wrap:anywhere] whitespace-normal">{row.campaign.name}</span>
              {status && status !== "New" && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={cn("shrink-0", row.briefPending || row.status === "researching" ? "text-gold2" : undefined)}>{status}</span>
                </>
              )}
            </span>
          </span>
        )}
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "mt-1.5 size-3.5 shrink-0 text-inkfaint transition-opacity sm:mt-2",
            active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
          )}
        />
      </button>
    </li>
  );
}

type Props = {
  data: ProspectResults | null;
  loading: boolean;
  error: string;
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
  listRef: RefObject<HTMLUListElement | null>;
};

export default function ProspectListPane({
  data,
  loading,
  error,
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
  listRef,
}: Props) {
  const compact = density === "compact";

  return (
    <div
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
      aria-busy={loading}
    >
      <div className="flex flex-none items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <p className="text-xs font-medium text-inkmuted" aria-live="polite">
          {loading && !data
            ? "Loading prospects…"
            : `${data?.total ?? 0} ${data?.total === 1 ? "prospect" : "prospects"}`}
        </p>
        <p className="hidden font-mono text-[10px] text-inkfaint sm:block">
          <kbd>↑</kbd> <kbd>↓</kbd> move <span aria-hidden="true">·</span> <kbd>/</kbd> search
        </p>
      </div>

      {error && (
        <p role="alert" className="border-b border-line px-4 py-2.5 text-sm text-inkmuted">
          {error}{" "}
          <button type="button" className="underline" onClick={onRetry}>Refresh</button>
        </p>
      )}

      <div className="desk-scroll min-h-0 flex-1 lg:overflow-y-auto">
        {loading ? (
          <div className="p-4">
            <p role="status" className="text-sm text-inkmuted">Loading prospects…</p>
            <div className="workspace-scan mt-3" aria-hidden="true" />
          </div>
        ) : data && (data.prospects.length ? (
          <ul ref={listRef} aria-label="Prospect results" className="divide-y divide-line/70">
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

      {data && data.total > 0 && (
        <footer className="flex flex-none items-center justify-between gap-2 border-t border-line px-4 py-2.5">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={loading || page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <span className="font-mono text-[11px] tabular-nums text-inkmuted">{page} / {pages}</span>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={loading || page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </footer>
      )}
    </div>
  );
}
