import type { WorkItem } from "./work-items";

export const SEARCH_ROUND_LIMIT = 8;

export type QueueRowState = "running" | "waiting" | "retrying" | "saved" | "attention" | "stopped";
export type QueuePhase = "search" | "research" | "signals" | "target";
export type QueueOutcome = "active" | "completed" | "failed" | "cancelled";

export type QueueRow = {
  id: string;
  label: string;
  state: QueueRowState;
  /** Place in line for leads that have not started yet, in worker order. */
  position: number | null;
  attempts: number;
  message: string | null;
  retryAt: number | null;
  pending: boolean;
  raw: NonNullable<WorkItem["raw"]>;
};

export type QueueCounts = {
  saved: number;
  running: number;
  waiting: number;
  retrying: number;
  attention: number;
  stopped: number;
};

export type QueueView = {
  phase: QueuePhase;
  outcome: QueueOutcome;
  active: boolean;
  headline: string;
  detail: string;
  warning: string | null;
  total: number;
  saved: number;
  percent: number;
  counts: QueueCounts;
  now: QueueRow[];
  next: QueueRow[];
  blocked: QueueRow[];
  done: QueueRow[];
  stopped: QueueRow[];
  rows: QueueRow[];
};

export type QueueJobInput = {
  phase: string;
  status: string;
  items?: WorkItem[] | null;
  total?: number;
  saved?: number;
  found?: number;
  requested?: number;
  round?: number;
  warning?: string | null;
};

const PHASES: QueuePhase[] = ["search", "research", "signals", "target"];

function phaseOf(phase: string): QueuePhase {
  return (PHASES as string[]).includes(phase) ? (phase as QueuePhase) : "research";
}

function outcomeOf(status: string): QueueOutcome {
  if (status === "queued" || status === "running") return "active";
  if (status === "failed") return "failed";
  if (status === "cancelled") return "cancelled";
  return "completed";
}

function stateOf(item: WorkItem, outcome: QueueOutcome): QueueRowState {
  if (outcome === "cancelled" && item.status !== "done") return "stopped";
  switch (item.status) {
    case "running":
      return "running";
    case "retrying":
      return "retrying";
    case "done":
      return "saved";
    case "needs attention":
      return "attention";
    default:
      return "waiting";
  }
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function attentionPhrase(count: number) {
  return `${count} ${count === 1 ? "needs" : "need"} attention`;
}

function researchCopy(outcome: QueueOutcome, saved: number, total: number, counts: QueueCounts) {
  const savedLine = total > 0 ? `${saved} of ${total} briefs saved` : "No leads queued";
  if (outcome === "active") {
    const parts = [savedLine];
    if (counts.running > 0) parts.push(`${counts.running} in progress`);
    const waiting = counts.waiting + counts.retrying;
    if (waiting > 0) parts.push(`${waiting} waiting`);
    if (counts.attention > 0) parts.push(attentionPhrase(counts.attention));
    return { headline: "Researching leads", detail: parts.join(" · ") };
  }
  if (outcome === "cancelled") {
    return {
      headline: "Research stopped",
      detail: total > 0 ? `Saved ${saved} of ${total} briefs before stopping.` : "Stopped before any lead was researched.",
    };
  }
  if (outcome === "failed") {
    return { headline: "Research run interrupted", detail: "Saved results are kept. Retry the leads that need attention." };
  }
  if (counts.attention > 0) {
    return { headline: "Research finished with gaps", detail: `${savedLine} · ${attentionPhrase(counts.attention)}.` };
  }
  return { headline: "Research complete", detail: total > 0 ? `${savedLine}. Open a lead to review its brief.` : savedLine };
}

function searchCopy(outcome: QueueOutcome, job: QueueJobInput, counts: QueueCounts) {
  const found = job.found || 0;
  const requested = job.requested || 0;
  const foundLine = requested > 0 ? `${found} of ${requested} contacts found` : `${pluralize(found, "contact")} found`;
  if (outcome === "active") {
    const round = Math.min((job.round || 0) + 1, SEARCH_ROUND_LIMIT);
    return { headline: "Finding leads", detail: `Round ${round} of ${SEARCH_ROUND_LIMIT} · ${foundLine}` };
  }
  if (outcome === "cancelled") {
    return {
      headline: "Lead search stopped",
      detail: requested > 0 ? `Added ${found} of ${requested} contacts before stopping.` : foundLine,
    };
  }
  if (outcome === "failed") return { headline: "Lead search interrupted", detail: "Retry the search from the queue." };
  if (counts.attention > 0) return { headline: "Lead search finished with gaps", detail: `${foundLine} · retry to keep searching.` };
  return { headline: "Lead search complete", detail: `${foundLine}.` };
}

function signalsCopy(outcome: QueueOutcome, saved: number) {
  if (outcome === "active") return { headline: "Checking signals", detail: `${pluralize(saved, "new signal")} found so far` };
  if (outcome === "cancelled") return { headline: "Signal check stopped", detail: `${pluralize(saved, "new signal")} added before stopping.` };
  if (outcome === "failed") return { headline: "Signal check interrupted", detail: "Retry the check from the queue." };
  return { headline: "Signal check complete", detail: `${pluralize(saved, "new signal")} found.` };
}

function targetCopy(outcome: QueueOutcome, saved: number) {
  if (outcome === "active") return { headline: "Researching target account", detail: "Checking public sources for people at this company." };
  if (outcome === "cancelled") return { headline: "Target account research stopped", detail: "No changes were saved." };
  if (outcome === "failed") return { headline: "Target account research interrupted", detail: "Retry from the queue." };
  return { headline: "Target account ready", detail: `${pluralize(saved, "contact")} found.` };
}

export function buildQueueView(job: QueueJobInput): QueueView {
  const phase = phaseOf(job.phase);
  const outcome = outcomeOf(job.status);
  const active = outcome === "active";
  const items = Array.isArray(job.items) ? job.items : [];

  const rows: QueueRow[] = items.map((item) => ({
    id: item.id,
    label: item.label || item.id,
    state: stateOf(item, outcome),
    position: null,
    attempts: item.attempts || 0,
    message: item.message || null,
    retryAt: item.retryAt ?? null,
    pending: Boolean(item.pending),
    raw: item.raw ?? [],
  }));

  let line = 0;
  for (const row of rows) {
    if (row.state === "waiting") row.position = ++line;
  }

  const counts: QueueCounts = { saved: 0, running: 0, waiting: 0, retrying: 0, attention: 0, stopped: 0 };
  for (const row of rows) counts[row.state]++;

  const total = rows.length || job.total || 0;
  const saved = rows.length ? counts.saved : Math.min(job.saved || 0, total);
  if (!rows.length) counts.saved = saved;
  const percent = total > 0 ? Math.min(100, Math.round((saved / total) * 100)) : 0;

  const copy =
    phase === "search" ? searchCopy(outcome, job, counts)
      : phase === "signals" ? signalsCopy(outcome, saved)
        : phase === "target" ? targetCopy(outcome, saved)
          : researchCopy(outcome, saved, total, counts);

  return {
    phase,
    outcome,
    active,
    ...copy,
    warning: job.warning || null,
    total,
    saved,
    percent,
    counts,
    now: rows.filter((row) => row.state === "running"),
    next: rows.filter((row) => row.state === "waiting" || row.state === "retrying"),
    blocked: rows.filter((row) => row.state === "attention"),
    done: rows.filter((row) => row.state === "saved"),
    stopped: rows.filter((row) => row.state === "stopped"),
    rows,
  };
}

export function retrySeconds(retryAt: number | null | undefined, now: number) {
  if (!retryAt || !now) return 0;
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}
