import type { CampaignJob, Prisma } from "@prisma/client";
import type { SearchHit } from "./web-search";

export type WorkItem = {
  id: string;
  label: string;
  status: "queued" | "running" | "retrying" | "done" | "needs attention";
  attempts: number;
  retryAt?: number;
  message?: string;
  pending?: boolean;
  throttled?: boolean;
  callPreview?: string;
  raw?: { name: string; url: string; snippet: string; date: string; olderResults: boolean }[];
};

export const makeItem = (id: string, label = id): WorkItem => ({ id, label, status: "queued", attempts: 0 });
export function itemsOf(job: Pick<CampaignJob, "items" | "phase" | "prospectIds" | "cursor" | "targetUrl">) {
  if (Array.isArray(job.items) && job.items.length) return job.items as WorkItem[];
  // Resume runs submitted by a previous deployment.
  if (job.phase === "search") return [makeItem("search", "Find leads")];
  if (job.phase === "target") return [makeItem("target", job.targetUrl || "Target account")];
  return job.prospectIds.map((id, i) => {
    const row = makeItem(id);
    if (i < job.cursor) row.status = "done";
    return row;
  });
}
export function begin(items: WorkItem[], size = 6) {
  const selected = items.filter(item => item.status === "running" || item.status === "queued" ||
    (item.status === "retrying" && (item.retryAt || 0) <= Date.now())).slice(0, size);
  for (const row of selected) {
    delete row.callPreview;
    if (row.status !== "running") row.attempts++;
    row.status = "running";
    delete row.retryAt;
  }
  return selected;
}
export function retry(row: WorkItem, message: string, permanent = false) {
  row.message = message;
  if (permanent || row.attempts >= 5) {
    row.status = "needs attention";
    delete row.retryAt;
  } else {
    row.status = "retrying";
    row.retryAt = Date.now() + 15_000 * 4 ** (row.attempts - 1);
  }
}
// Wait for capacity once per campaign instead of burning attempts on every queued lead.
export function rateLimitedRetry(row: WorkItem, until: number) {
  retry(row, "AI rate limit reached. Evidence saved without charge.");
  row.throttled = true;
  if (row.status === "retrying") {
    row.retryAt = Math.max(until, Date.now() + Math.min(240_000, 60_000 * 2 ** (row.attempts - 1)));
    row.message += " Retrying automatically.";
  }
}
export function rawSources(hits: SearchHit[]) {
  return hits.filter(h => /^https?:\/\//i.test(h.url)).slice(0, 12).map(h => ({
    name: h.name.slice(0, 180), url: h.url, date: h.date, snippet: h.snippet.slice(0, 400), olderResults: !!h.olderResults,
  }));
}
export function progress(items: WorkItem[]): Prisma.CampaignJobUpdateInput {
  const failed = items.filter(i => i.status === "needs attention").length;
  const cursor = failed + items.filter(i => i.status === "done").length;
  const next = Math.min(...items.map(item => item.status === "retrying" ? item.retryAt || 0 :
    ["queued","running"].includes(item.status) ? 0 : Infinity));
  return { items, failed, cursor, total: items.length, preliminary: items.filter(i => i.pending).length,
    status: cursor === items.length ? "completed" : "queued",
    nextRunAt: next && Number.isFinite(next) ? new Date(next) : null,
    warning: failed ? "Review the items that need attention. Completed results are saved." : null };
}
