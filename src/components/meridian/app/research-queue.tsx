"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Check,
  CircleStop,
  Keyboard,
  Loader2,
  Plus,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, type CampaignJobDto } from "@/lib/client-api";
import { resolveQueueShortcut, type QueueShortcutAction } from "@/lib/research/queue-shortcuts";
import {
  buildQueueView,
  retrySeconds,
  SEARCH_ROUND_LIMIT,
  type QueueRow,
  type QueueRowState,
  type QueueView,
} from "@/lib/research/queue-view";
import { DomainMark } from "@/components/meridian/app/source-ledger";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function useTick(active: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [active]);
  return now;
}

function LiveDot({ tone }: { tone: "live" | "idle" | "warning" }) {
  return (
    <span aria-hidden="true" className="grid size-4 flex-none place-items-center">
      {tone === "idle" ? (
        <span className="size-2 rounded-full bg-line2" />
      ) : (
        <span className={cn("hx-live-dot", tone === "warning" ? "text-warning" : "text-gold")} />
      )}
    </span>
  );
}

function stripTone(view: QueueView): "live" | "idle" | "warning" {
  if (view.active) return "live";
  if (view.outcome === "failed" || view.counts.attention > 0 || view.counts.stopped > 0) return "warning";
  return "idle";
}

function runProgress(job: CampaignJobDto, view: QueueView) {
  if (view.phase === "search") {
    const requested = job.requested || 0;
    if (requested <= 0) return null;
    return { value: Math.min(job.found || 0, requested), max: requested, label: `${job.found || 0} of ${requested} new contacts found` };
  }
  if (view.total <= 0) return null;
  return { value: view.saved, max: view.total, label: `${view.saved} of ${view.total} briefs saved` };
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts                                                  */
/* ------------------------------------------------------------------ */

const OVERLAY_SELECTOR =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]';
const ACTIVATOR_SELECTOR =
  'button, a[href], summary, input, select, textarea, [role="button"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]';
const TYPING_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"], [role="combobox"], [role="searchbox"]';

function matchesSelector(target: EventTarget | null, selector: string) {
  return target instanceof Element ? Boolean(target.closest(selector)) : false;
}

type ShortcutOptions = {
  hasRows: boolean;
  canClear: boolean;
  canOpen: boolean;
  canRetry: boolean;
  canStart: boolean;
  canStop: boolean;
  onAction: (action: QueueShortcutAction) => void;
};

function useQueueShortcuts(options: ShortcutOptions) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = latest.current;
      const action = resolveQueueShortcut(
        {
          key: event.key,
          modifier: event.metaKey || event.ctrlKey || event.altKey,
          composing: event.isComposing || event.keyCode === 229,
          repeat: event.repeat,
          editing: matchesSelector(event.target, TYPING_SELECTOR),
          overlayOpen: Boolean(document.querySelector(OVERLAY_SELECTOR)),
          nativeActivator: matchesSelector(event.target, ACTIVATOR_SELECTOR),
        },
        current,
      );
      if (!action) return;
      event.preventDefault();
      current.onAction(action);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-line2 bg-bg2 px-1.5 font-mono text-[10.5px] font-medium leading-none text-ink">
      {children}
    </kbd>
  );
}

const SHORTCUT_ITEMS = {
  idle: [
    { keys: ["S"], label: "Start research on queued leads" },
    { keys: ["?"], label: "Show keyboard shortcuts" },
  ],
  active: [
    { keys: ["J", "K", "↑", "↓"], label: "Move between rows" },
    { keys: ["Enter", "O"], label: "Open the selected lead's brief" },
    { keys: ["R"], label: "Retry the selected lead, or the first one needing attention" },
    { keys: ["S"], label: "Start research on waiting leads" },
    { keys: ["X"], label: "Stop the active run" },
    { keys: ["Esc"], label: "Clear the selected row" },
    { keys: ["?"], label: "Show keyboard shortcuts" },
  ],
} as const;

function ShortcutsButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      size="sm"
      variant="ghost"
      className="h-8 gap-1.5 px-2.5 text-inkmuted hover:text-ink"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-keyshortcuts="?"
    >
      <Keyboard className="size-3.5" aria-hidden="true" />
      Shortcuts
      <Kbd>?</Kbd>
    </Button>
  );
}

function QueueShortcutsDialog({
  open,
  onOpenChange,
  scope,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: "idle" | "active";
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] border-line bg-popover text-ink">
        <DialogHeader>
          <DialogTitle className="text-ink">Research queue shortcuts</DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed text-inkmuted">
            Shortcuts work while the Queue tab is open. They pause while you type in a field or another dialog is open.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-bg2/40">
          {SHORTCUT_ITEMS[scope].map((item) => (
            <li key={item.label} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <span className="text-pretty text-sm text-ink">{item.label}</span>
              <span className="flex flex-none items-center gap-1">
                {item.keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

type RowNav = {
  cursor: string | null;
  registerRow: (id: string, el: HTMLLIElement | null) => void;
  onActivateRow: (id: string) => void;
};

/* ------------------------------------------------------------------ */
/* Summary strip shown above the campaign tabs                         */
/* ------------------------------------------------------------------ */

export function ResearchRunStrip({
  job,
  canManage,
  stopping,
  onStop,
  onOpenQueue,
}: {
  job: CampaignJobDto;
  canManage: boolean;
  stopping: boolean;
  onStop: () => void;
  onOpenQueue: () => void;
}) {
  const view = useMemo(() => buildQueueView(job), [job]);
  const bar = runProgress(job, view);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-panel px-4 py-3.5">
      <LiveDot tone={stripTone(view)} />
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-sm font-semibold tracking-tight text-ink">{view.headline}</p>
          <p role="status" className="text-xs text-inkmuted">{view.detail}</p>
        </div>
        {bar && (
          <progress
            className="mt-2 block h-1 w-full accent-[var(--gold)]"
            max={Math.max(bar.max, 1)}
            value={bar.value}
            aria-label={bar.label}
          />
        )}
      </div>
      <div className="flex flex-none items-center gap-1.5">
        <Button size="sm" variant="ghost" className="h-8 px-2.5 text-inkmuted hover:text-ink" onClick={onOpenQueue}>
          Open queue <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
        {view.active && canManage && (
          <Button size="sm" variant="outline" className="h-8 border-line2" onClick={onStop} disabled={stopping}>
            {stopping ? <Loader2 className="size-3.5 animate-spin" /> : <CircleStop className="size-3.5" aria-hidden="true" />}
            {stopping ? "Stopping…" : "Stop"}
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Research queue tab                                                  */
/* ------------------------------------------------------------------ */

type QueueProps = {
  campaignId: string;
  job: CampaignJobDto | null;
  pendingCount: number;
  canManage: boolean;
  stopping: boolean;
  starting: boolean;
  onStart: () => void;
  onStop: () => void;
  onOpenProspect?: (id: string) => void;
  onAddLeads: () => void;
  onJobChange: (job: CampaignJobDto | null) => void;
};

export default function ResearchQueue(props: QueueProps) {
  const { job, pendingCount, canManage, stopping, starting, onStart, onAddLeads } = props;
  const view = useMemo(() => (job ? buildQueueView(job) : null), [job]);

  if (!job || !view) {
    return <IdleQueue pendingCount={pendingCount} canManage={canManage} starting={starting} onStart={onStart} onAddLeads={onAddLeads} />;
  }

  return <ActiveQueue {...props} job={job} view={view} />;
}

function IdleQueue({
  pendingCount,
  canManage,
  starting,
  onStart,
  onAddLeads,
}: {
  pendingCount: number;
  canManage: boolean;
  starting: boolean;
  onStart: () => void;
  onAddLeads: () => void;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  const leads = `${pendingCount} ${pendingCount === 1 ? "lead" : "leads"}`;
  const canStart = canManage && pendingCount > 0 && !starting;

  useQueueShortcuts({
    hasRows: false,
    canClear: false,
    canOpen: false,
    canRetry: false,
    canStart,
    canStop: false,
    onAction: (action) => {
      if (action === "help") setHelpOpen(true);
      else if (action === "start") onStart();
    },
  });

  return (
    <section aria-label="Research queue" className="mt-6 overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-5 py-6">
        <div className="max-w-2xl">
          <p className="mono-label">Research queue</p>
          <h2 className="mt-2 text-balance text-xl font-semibold tracking-tight text-ink">
            {pendingCount > 0 ? `${leads} ready to research` : "Nothing in the queue"}
          </h2>
          <p className="mt-1.5 text-pretty text-sm leading-relaxed text-inkmuted">
            {canManage
              ? pendingCount > 0
                ? "Leads run in batches of six, in order. Each saved brief uses one brief from your monthly allowance — you can leave this page while research continues."
                : "Add leads to this campaign and start research. Queued leads appear here with live progress, and anything that needs attention can be retried individually."
              : "Only workspace admins can start research. Leads queued by an admin appear here with live progress."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManage && (pendingCount > 0 ? (
            <Button onClick={onStart} disabled={starting} aria-keyshortcuts="S">
              {starting ? <Loader2 className="size-4 animate-spin" /> : <BrainCircuit className="size-4" aria-hidden="true" />}
              {starting ? "Starting…" : `Research ${leads}`}
            </Button>
          ) : (
            <Button variant="outline" className="border-line2" onClick={onAddLeads}>
              <Plus className="size-4" aria-hidden="true" /> Add leads
            </Button>
          ))}
          <ShortcutsButton onClick={() => setHelpOpen(true)} />
        </div>
      </div>
      <QueueShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} scope="idle" />
    </section>
  );
}

function ActiveQueue({
  campaignId,
  job,
  view,
  pendingCount,
  canManage,
  stopping,
  starting,
  onStart,
  onStop,
  onOpenProspect,
  onJobChange,
}: QueueProps & { job: CampaignJobDto; view: QueueView }) {
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<{ jobId: string; message: string } | null>(null);
  const [showAllDone, setShowAllDone] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const rowEls = useRef(new Map<string, HTMLLIElement>());
  const focusOnCursorRef = useRef(false);
  const ticking = view.active || view.counts.retrying > 0;
  const now = useTick(ticking);

  async function retryItem(itemId: string) {
    setRetryError(null);
    setRetryingId(itemId);
    try {
      const result = await api.retryItem(campaignId, job.id, itemId);
      onJobChange(result.job);
    } catch (error) {
      setRetryError({ jobId: job.id, message: error instanceof Error ? error.message : "The retry could not start." });
    } finally {
      setRetryingId(null);
    }
  }

  const error = retryError?.jobId === job.id ? retryError.message : "";
  const retry = (row: QueueRow) => void retryItem(row.id);
  const canRetry = canManage && job.status !== "cancelled" && job.status !== "running";
  const doneHidden = !showAllDone && view.done.length > 6 ? view.done.length - 6 : 0;
  const doneRows = doneHidden ? view.done.slice(0, 6) : view.done;

  const navigableRows = view.phase === "search" ? [] : [...view.now, ...view.next, ...view.blocked, ...view.stopped, ...doneRows];
  const cursorRow = cursor ? navigableRows.find((row) => row.id === cursor) ?? null : null;
  const openableRow = cursorRow && view.phase === "research" && onOpenProspect ? cursorRow : null;
  const retryTarget =
    cursorRow && canRetry && (cursorRow.state === "attention" || cursorRow.state === "retrying")
      ? cursorRow
      : view.blocked.find((row) => row.state === "attention" || row.state === "retrying") ?? null;

  const registerRow = useCallback((id: string, el: HTMLLIElement | null) => {
    if (el) rowEls.current.set(id, el);
    else rowEls.current.delete(id);
  }, []);

  useEffect(() => {
    if (!cursor || !focusOnCursorRef.current) return;
    focusOnCursorRef.current = false;
    const el = rowEls.current.get(cursor);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  function moveCursor(step: number) {
    if (navigableRows.length === 0) return;
    const index = cursorRow ? navigableRows.indexOf(cursorRow) : -1;
    const nextIndex =
      index < 0
        ? step > 0 ? 0 : navigableRows.length - 1
        : Math.max(0, Math.min(navigableRows.length - 1, index + step));
    const next = navigableRows[nextIndex];
    if (next.id === cursor) {
      rowEls.current.get(next.id)?.scrollIntoView({ block: "nearest" });
      return;
    }
    focusOnCursorRef.current = true;
    setCursor(next.id);
  }

  function clearCursor() {
    if (!cursor) return;
    const el = rowEls.current.get(cursor);
    if (el && el.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setCursor(null);
  }

  useQueueShortcuts({
    hasRows: navigableRows.length > 0,
    canClear: Boolean(cursor),
    canOpen: Boolean(openableRow),
    canRetry: canRetry && retryingId === null && Boolean(retryTarget),
    canStart: canManage && !view.active && pendingCount > 0 && !starting,
    canStop: view.active && canManage && !stopping,
    onAction: (action) => {
      switch (action) {
        case "help":
          setHelpOpen(true);
          break;
        case "clear":
          clearCursor();
          break;
        case "next":
          moveCursor(1);
          break;
        case "prev":
          moveCursor(-1);
          break;
        case "open":
          if (openableRow) onOpenProspect?.(openableRow.id);
          break;
        case "retry":
          if (retryTarget && retryingId === null) retry(retryTarget);
          break;
        case "start":
          onStart();
          break;
        case "stop":
          onStop();
          break;
      }
    },
  });

  const nav: RowNav = { cursor: cursorRow?.id ?? null, registerRow, onActivateRow: setCursor };

  return (
    <section aria-label="Research queue" className="mt-6 overflow-hidden rounded-2xl border border-line bg-panel">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-5 pb-4 pt-5">
        <div className="min-w-0 flex-1">
          <p className="mono-label flex items-center gap-2">
            <LiveDot tone={stripTone(view)} />
            Research queue
          </p>
          <h2 className="mt-2 text-balance text-xl font-semibold tracking-tight text-ink">{view.headline}</h2>
          <p role="status" className="mt-1 max-w-2xl text-pretty text-sm leading-relaxed text-inkmuted">{view.detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!view.active && canManage && pendingCount > 0 && (
            <Button size="sm" onClick={onStart} disabled={starting} aria-keyshortcuts="S">
              {starting ? <Loader2 className="size-3.5 animate-spin" /> : <BrainCircuit className="size-3.5" aria-hidden="true" />}
              {starting ? "Starting…" : `Research ${pendingCount} waiting`}
            </Button>
          )}
          {view.active && canManage && (
            <Button variant="outline" size="sm" className="border-line2" onClick={onStop} disabled={stopping} aria-keyshortcuts="X">
              {stopping ? <Loader2 className="size-3.5 animate-spin" /> : <CircleStop className="size-3.5" aria-hidden="true" />}
              {stopping ? "Stopping…" : "Stop run"}
            </Button>
          )}
          <ShortcutsButton onClick={() => setHelpOpen(true)} />
        </div>
      </header>

      {view.warning && (
        <p className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-ink">
          <AlertCircle className="mt-px size-3.5 flex-none text-warning" aria-hidden="true" />
          <span>{view.warning}</span>
        </p>
      )}

      {view.phase === "search" ? (
        <SearchQueueBody job={job} view={view} canRetry={canRetry} retryingId={retryingId} onRetry={retry} />
      ) : view.rows.length === 0 ? (
        <p className="border-t border-line px-5 py-6 text-sm text-inkmuted">No leads were included in this run.</p>
      ) : (
        <>
          <QueueMeter view={view} />
          <div className="border-t border-line">
            {view.now.length > 0 && (
              <QueueSection title="In progress" rows={view.now} nav={nav} jobStatus={job.status} phase={view.phase} now={now} canRetry={canRetry} retryingId={retryingId} onRetry={retry} onOpenProspect={onOpenProspect} />
            )}
            {view.next.length > 0 && (
              <QueueSection title="Up next" hint="In queue order" rows={view.next} nav={nav} jobStatus={job.status} phase={view.phase} now={now} canRetry={canRetry} retryingId={retryingId} onRetry={retry} onOpenProspect={onOpenProspect} />
            )}
            {view.blocked.length > 0 && (
              <QueueSection title="Needs attention" tone="warning" rows={view.blocked} nav={nav} jobStatus={job.status} phase={view.phase} now={now} canRetry={canRetry} retryingId={retryingId} onRetry={retry} onOpenProspect={onOpenProspect} />
            )}
            {view.stopped.length > 0 && (
              <QueueSection title="Stopped" rows={view.stopped} nav={nav} jobStatus={job.status} phase={view.phase} now={now} canRetry={canRetry} retryingId={retryingId} onRetry={retry} onOpenProspect={onOpenProspect} />
            )}
            {view.done.length > 0 && (
              <QueueSection
                title="Saved"
                rows={doneRows}
                nav={nav}
                jobStatus={job.status}
                phase={view.phase}
                now={now}
                canRetry={canRetry}
                retryingId={retryingId}
                onRetry={retry}
                onOpenProspect={onOpenProspect}
                footer={doneHidden > 0 ? (
                  <li className="px-5 py-2.5">
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-inkmuted hover:text-ink" onClick={() => setShowAllDone(true)}>
                      Show {doneHidden} more saved
                    </Button>
                  </li>
                ) : undefined}
              />
            )}
          </div>
        </>
      )}

      <QueueShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} scope="active" />

      <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line bg-bg2/60 px-5 py-3 text-xs text-inkmuted">
        <span>{view.active ? "Research continues in the background — you can leave this page." : "Completed results are saved and stay available in Prospects."}</span>
        {!canManage && <span>Only workspace admins can start, stop or retry runs.</span>}
        {error && <span role="alert" className="text-destructive">{error}</span>}
      </footer>
    </section>
  );
}

function QueueMeter({ view }: { view: QueueView }) {
  const waiting = view.counts.waiting + view.counts.retrying;
  return (
    <div className="border-t border-line px-5 py-4">
      <progress
        className="block h-1.5 w-full accent-[var(--gold)]"
        max={Math.max(view.total, 1)}
        value={Math.min(view.saved, Math.max(view.total, 1))}
        aria-label={`${view.saved} of ${view.total} briefs saved`}
      />
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Queue summary">
        {view.counts.saved > 0 && <MeterStat tone="mint" label="Saved" value={view.counts.saved} />}
        {view.counts.running > 0 && <MeterStat tone="gold" label="In progress" value={view.counts.running} live />}
        {waiting > 0 && <MeterStat tone="muted" label="Waiting" value={waiting} />}
        {view.counts.attention > 0 && <MeterStat tone="warning" label="Needs attention" value={view.counts.attention} />}
        {view.counts.stopped > 0 && <MeterStat tone="muted" label="Stopped" value={view.counts.stopped} />}
      </ul>
    </div>
  );
}

const METER_DOT: Record<string, string> = {
  mint: "bg-mint",
  gold: "bg-gold",
  warning: "bg-warning",
  muted: "bg-line2",
};

function MeterStat({ tone, label, value, live = false }: { tone: "mint" | "gold" | "warning" | "muted"; label: string; value: number; live?: boolean }) {
  return (
    <li className="inline-flex items-center gap-1.5 text-xs text-inkmuted">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", METER_DOT[tone], live && "motion-safe:animate-pulse")} />
      <span>{label}</span>
      <span className="font-mono text-[11px] tabular-nums text-ink">{value}</span>
    </li>
  );
}

function QueueSection({
  title,
  hint,
  tone,
  rows,
  nav,
  jobStatus,
  phase,
  now,
  canRetry,
  retryingId,
  onRetry,
  onOpenProspect,
  footer,
}: {
  title: string;
  hint?: string;
  tone?: "warning";
  rows: QueueRow[];
  nav: RowNav;
  jobStatus: string;
  phase: string;
  now: number;
  canRetry: boolean;
  retryingId: string | null;
  onRetry: (row: QueueRow) => void;
  onOpenProspect?: (id: string) => void;
  footer?: ReactNode;
}) {
  return (
    <section className="border-t border-line first:border-t-0" aria-label={title}>
      <header className={cn("flex items-baseline justify-between gap-3 px-5 py-2", tone === "warning" ? "bg-warning/[0.06]" : "bg-bg2/60")}>
        <h3 className={cn("mono-label", tone === "warning" && "text-warning")}>{title}</h3>
        <span className="flex items-center gap-2 font-mono text-[10.5px] tabular-nums text-inkfaint">
          {hint && <span className="font-sans text-[10.5px]">{hint}</span>}
          {rows.length}
        </span>
      </header>
      <ol className="divide-y divide-line">
        {rows.map((row) => (
          <QueueRowItem
            key={row.id}
            row={row}
            active={nav.cursor === row.id}
            registerRow={nav.registerRow}
            onActivate={() => nav.onActivateRow(row.id)}
            jobStatus={jobStatus}
            phase={phase}
            now={now}
            canRetry={canRetry}
            retrying={retryingId === row.id}
            busy={retryingId !== null}
            onRetry={() => onRetry(row)}
            onOpenProspect={onOpenProspect}
          />
        ))}
        {footer}
      </ol>
    </section>
  );
}

function StateNode({ state, position }: { state: QueueRowState; position: number | null }) {
  const base = "grid size-6 flex-none place-items-center rounded-full border font-mono text-[10px] font-semibold tabular-nums";
  if (state === "running") return <span aria-hidden="true" className={cn(base, "border-goldline bg-goldsoft text-gold")}><Loader2 className="size-3 animate-spin" /></span>;
  if (state === "saved") return <span aria-hidden="true" className={cn(base, "border-mint/30 bg-mintsoft text-mintink")}><Check className="size-3" /></span>;
  if (state === "attention") return <span aria-hidden="true" className={cn(base, "border-warning/30 bg-warning/10 text-warning")}><AlertCircle className="size-3" /></span>;
  if (state === "retrying") return <span aria-hidden="true" className={cn(base, "border-goldline bg-panel text-gold2")}><RotateCw className="size-3" /></span>;
  if (state === "stopped") return <span aria-hidden="true" className={cn(base, "border-line bg-bg2 text-inkfaint")}><CircleStop className="size-3" /></span>;
  return <span aria-hidden="true" className={cn(base, "border-line2 bg-panel text-inkfaint")}>{position ?? "·"}</span>;
}

const ROW_STATUS_COLOR: Record<QueueRowState, string> = {
  running: "text-gold",
  waiting: "text-inkfaint",
  retrying: "text-gold2",
  saved: "text-inkmuted",
  attention: "text-warning",
  stopped: "text-inkfaint",
};

function QueueRowItem({
  row,
  active,
  registerRow,
  onActivate,
  jobStatus,
  phase,
  now,
  canRetry,
  retrying,
  busy,
  onRetry,
  onOpenProspect,
}: {
  row: QueueRow;
  active: boolean;
  registerRow: (id: string, el: HTMLLIElement | null) => void;
  onActivate: () => void;
  jobStatus: string;
  phase: string;
  now: number;
  canRetry: boolean;
  retrying: boolean;
  busy: boolean;
  onRetry: () => void;
  onOpenProspect?: (id: string) => void;
}) {
  const retryIn = retrySeconds(row.retryAt, now);
  const statusLabel =
    row.state === "running" ? "In progress"
      : row.state === "waiting" ? "Queued"
        : row.state === "retrying" ? (retryIn > 0 ? `Retry in ${retryIn}s` : "Retry scheduled")
          : row.state === "saved" ? (phase === "research" ? "Saved" : "Done")
            : row.state === "attention" ? "Needs attention"
              : "Stopped";
  const openable = phase === "research" && row.id !== "search" && Boolean(onOpenProspect);
  const showRetry = canRetry && jobStatus !== "cancelled" && (row.state === "attention" || row.state === "retrying");

  return (
    <li
      ref={(el) => registerRow(row.id, el)}
      tabIndex={-1}
      onFocus={onActivate}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 outline-none transition-colors",
        active ? "bg-bg2 shadow-[inset_3px_0_0_0_var(--gold)]" : row.state === "running" && "bg-goldsoft/40",
      )}
    >
      <StateNode state={row.state} position={row.position} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {openable ? (
            <button
              type="button"
              onClick={() => onOpenProspect?.(row.id)}
              className="rounded text-left text-sm font-semibold tracking-tight text-ink underline-offset-4 transition-colors hover:text-gold hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {row.label}
            </button>
          ) : (
            <span className="text-sm font-semibold tracking-tight text-ink">{row.label}</span>
          )}
          <span className={cn("text-[11px] font-medium", ROW_STATUS_COLOR[row.state])}>{statusLabel}</span>
          {row.attempts > 1 && row.state !== "saved" && row.state !== "stopped" && (
            <span className="font-mono text-[10px] text-inkfaint">attempt {row.attempts}/5</span>
          )}
        </div>
        {row.message && <p className="mt-0.5 text-pretty text-xs leading-relaxed text-inkmuted">{row.message}</p>}
      </div>
      <div className="flex flex-none items-center gap-1.5">
        {showRetry && (
          <Button size="sm" variant="outline" className="h-7 border-line2 px-2.5 text-xs" disabled={busy} onClick={onRetry}>
            {retrying ? <Loader2 className="size-3 animate-spin" /> : <RotateCw className="size-3" aria-hidden="true" />}
            Retry
          </Button>
        )}
        {openable && row.state === "saved" && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-inkmuted hover:text-ink" onClick={() => onOpenProspect?.(row.id)}>
            Open brief <ArrowUpRight className="size-3" aria-hidden="true" />
          </Button>
        )}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Search phase: rounds, contact progress and unverified sources       */
/* ------------------------------------------------------------------ */

function SearchQueueBody({
  job,
  view,
  canRetry,
  retryingId,
  onRetry,
}: {
  job: CampaignJobDto;
  view: QueueView;
  canRetry: boolean;
  retryingId: string | null;
  onRetry: (row: QueueRow) => void;
}) {
  const row = view.rows[0];
  const raw = row?.raw ?? [];
  const requested = job.requested || 0;
  const found = Math.min(job.found || 0, requested || Number.MAX_SAFE_INTEGER);
  const round = Math.min(job.round + (view.active ? 1 : 0), SEARCH_ROUND_LIMIT);
  const canRetrySearch = canRetry && job.status !== "cancelled";

  return (
    <div className="border-t border-line px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: SEARCH_ROUND_LIMIT }, (_, index) => {
            const done = index < job.round;
            const current = view.active && index === job.round;
            return (
              <span
                key={index}
                className={cn(
                  "h-1.5 w-5 rounded-full",
                  done ? "bg-gold" : current ? "bg-gold/40 motion-safe:animate-pulse" : "bg-line",
                )}
              />
            );
          })}
        </div>
        <p className="font-mono text-[11px] tabular-nums text-inkmuted">Round {Math.max(1, round)} of {SEARCH_ROUND_LIMIT}</p>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-inkfaint">
        Search runs in rounds until enough contacts are found or public sources run dry.
      </p>

      {requested > 0 && (
        <div className="mt-3">
          <progress
            className="block h-1.5 w-full accent-[var(--gold)]"
            max={requested}
            value={found}
            aria-label={`${job.found} of ${requested} new contacts found`}
          />
          <p className="mt-1.5 text-xs text-inkmuted">
            <span className="font-mono tabular-nums text-ink">{job.found}</span> of {requested} new contacts found
          </p>
        </div>
      )}

      {view.blocked.map((blocked) => (
        <div key={blocked.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/25 bg-warning/[0.06] px-3.5 py-2.5">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-ink">
            <AlertCircle className="mt-px size-3.5 flex-none text-warning" aria-hidden="true" />
            <span>{blocked.message || "The search needs attention before it can continue."}</span>
          </p>
          {canRetrySearch && (
            <Button size="sm" variant="outline" className="h-7 border-line2 px-2.5 text-xs" disabled={retryingId !== null} onClick={() => onRetry(blocked)}>
              {retryingId === blocked.id ? <Loader2 className="size-3 animate-spin" /> : <RotateCw className="size-3" aria-hidden="true" />}
              Retry search
            </Button>
          )}
        </div>
      ))}

      {row?.message && !row.message.includes("needs attention") && <p className="mt-2 text-xs text-inkmuted">{row.message}</p>}

      {raw.length > 0 && (
        <div className="mt-4">
          <h3 className="mono-label">Unverified sources</h3>
          <p className="mt-1 text-xs leading-relaxed text-inkfaint">
            Raw search hits from the latest round. Names and roles are checked before a lead is added.
          </p>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line" aria-label="Unverified sources from the latest round">
            {raw.map((hit) => (
              <li key={hit.url} className="flex min-w-0 items-start gap-2.5 px-3 py-2.5">
                <span className="mt-0.5"><DomainMark label={hostOf(hit.url)} /></span>
                <div className="min-w-0 flex-1">
                  <a
                    href={hit.url}
                    target="_blank"
                    rel="noreferrer"
                    className="line-clamp-1 rounded text-xs font-medium text-ink underline-offset-2 transition-colors hover:text-gold hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {hit.name}
                  </a>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-inkmuted">{hit.snippet}</p>
                </div>
                <span className="flex-none font-mono text-[10px] text-inkfaint">
                  {hit.olderResults ? `Older · ${hit.date}` : hit.date}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
