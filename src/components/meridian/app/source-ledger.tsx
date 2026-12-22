"use client";

import { ArrowUpRight } from "lucide-react";
import type { BriefLedger, LedgerItem, LedgerStatus } from "@/lib/prospect-view";
import { cn } from "@/lib/utils";

const STATUS: Record<LedgerStatus, { label: string; className: string }> = {
  observed: { label: "OBSERVED", className: "border-goldline bg-goldsoft text-gold2" },
  inferred: { label: "INFERRED", className: "border-line2 bg-bg2 text-inkmuted" },
  gap: { label: "GAP", className: "border-warning/30 bg-warning/10 text-warning" },
};

export function StatusChip({ status }: { status: LedgerStatus }) {
  const meta = STATUS[status];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center rounded border px-1.5 font-mono text-[9.5px] font-semibold leading-none tracking-[0.08em]", meta.className)}>
      {meta.label}
    </span>
  );
}

/** Favicon-sized domain mark: the first letter of the host in a hairline square. */
export function DomainMark({ label, tone = "source" }: { label?: string; tone?: "source" | "reason" }) {
  const mark = tone === "reason" ? "AI" : (label || "•").replace(/^www\./, "").slice(0, 1).toUpperCase() || "•";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-[4px] border font-mono text-[8px] font-semibold leading-none",
        tone === "reason" ? "border-line2 bg-bg2 text-inkfaint" : "border-line bg-panel text-inkmuted",
      )}
    >
      {mark}
    </span>
  );
}

export function SourceLedgerRow({ item, compact = false, dense = false }: { item: LedgerItem; compact?: boolean; dense?: boolean }) {
  if (dense) {
    const sourceLabel = `${item.host || "Source"}${item.date ? ` · ${item.date}` : ""}`;
    return (
      <li className="flex min-w-0 items-start gap-2">
        <StatusChip status={item.status} />
        <span className="line-clamp-2 min-w-0 flex-1 text-xs leading-relaxed text-inkmuted" title={item.claim}>{item.claim}</span>
        {item.href ? (
          <a
            href={item.href}
            target="_blank"
            rel="noreferrer"
            title={sourceLabel}
            aria-label={`Open source on ${sourceLabel}`}
            className="grid size-5 shrink-0 place-items-center rounded text-inkfaint transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
        ) : item.meta ? (
          <span className="shrink-0 font-mono text-[10px] text-inkfaint">{item.meta}</span>
        ) : null}
      </li>
    );
  }

  return (
    <li className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1", compact ? "px-3 py-2" : "px-3.5 py-3")}>
      <span className="mt-0.5">
        <StatusChip status={item.status} />
      </span>
      <div className="min-w-0">
        <p className="break-words text-[13px] leading-relaxed text-ink">{item.claim}</p>
        {item.href ? (
          <a
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded font-mono text-[10.5px] text-inkfaint transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
          >
            <DomainMark label={item.host} />
            <span className="truncate">{item.host || "Source"}</span>
            {item.date && <span aria-hidden="true">·</span>}
            {item.date && <time dateTime={item.date}>{item.date}</time>}
            <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
            <span className="sr-only">Open source</span>
          </a>
        ) : (
          <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10.5px] text-inkfaint">
            {item.status === "inferred" && <DomainMark tone="reason" />}
            {item.meta || (item.status === "gap" ? "Needs verification" : "AI assessment")}
          </p>
        )}
      </div>
    </li>
  );
}

export function SourceLedger({
  items,
  empty,
  label,
  compact = false,
}: {
  items: LedgerItem[];
  empty?: string;
  label: string;
  compact?: boolean;
}) {
  if (!items.length) {
    return empty ? <p className="px-3.5 py-4 text-sm text-inkmuted">{empty}</p> : null;
  }
  return (
    <ul aria-label={label} className="divide-y divide-line">
      {items.map((item) => (
        <SourceLedgerRow key={item.id} item={item} compact={compact} />
      ))}
    </ul>
  );
}

export function SourceLedgerCounts({ ledger }: { ledger: BriefLedger }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-inkfaint">
      {ledger.observed.length > 0 && <span className="text-gold2">{ledger.observed.length} observed</span>}
      {ledger.observed.length > 0 && ledger.inferred.length > 0 && <span aria-hidden="true">·</span>}
      {ledger.inferred.length > 0 && <span>{ledger.inferred.length} inferred</span>}
    </span>
  );
}
