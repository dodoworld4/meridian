"use client";

import { useState } from "react";
import { api, type CampaignJobDto } from "@/lib/client-api";
import { Button } from "@/components/ui/button";

export default function JobItems({ job, campaignId, onRetry }: {
  job: CampaignJobDto; campaignId: string; onRetry: (job: CampaignJobDto) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!job.items?.length) return null;
  const items = job.items;
  const waiting = items.filter(item => item.status === "retrying").length;
  const raw = items.flatMap(item => item.raw ?? []);
  async function retry(itemId: string) {
    setError(""); setBusy(true);
    try { onRetry((await api.retryItem(campaignId, job.id, itemId)).job); }
    catch (e) { setError(e instanceof Error ? e.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <div className="mt-2 text-sm">
    {waiting > 0 && <p role="status">Retrying {waiting} {waiting === 1 ? "item" : "items"} automatically. You can close this tab.</p>}
    {items.some(i => i.message?.includes("older results")) && <p>Using older results.</p>}
    {items.some(i => i.message?.includes("backup source")) && <p>Using a backup source.</p>}
    <details className="mt-1">
      <summary className="cursor-pointer font-medium">Progress by item · {job.cursor}/{job.total}{job.failed ? " · " + job.failed + " need attention" : ""}</summary>
      <ul className="max-h-64 divide-y divide-line overflow-auto">
        {items.map(item => <li key={item.id} className="flex items-center justify-between gap-4 py-2">
          <span>{item.label} · {job.status === "cancelled" && item.status !== "done" ? "stopped" : item.callPreview && job.status==="running" ? "Call brief ready. Preparing details." : item.status}
            {item.attempts > 1 && " · attempt " + item.attempts + "/5"}
            {item.message && <span className="block text-xs text-inkmuted">{item.message}</span>}</span>
          {["needs attention", "retrying"].includes(item.status) && job.status !== "cancelled" &&
            <Button size="sm" variant="outline" disabled={busy || job.status === "running"} onClick={() => void retry(item.id)}>Retry</Button>}
        </li>)}
      </ul>
    </details>
    {error && <p role="alert">{error}</p>}
    {!!raw.length && <div className="mt-3 max-h-64 overflow-auto">
      <strong>Unverified sources</strong>
      {raw.map(h => <article className="my-2" key={h.url}>
        <a className="underline" href={h.url} target="_blank" rel="noopener noreferrer">{h.name}</a>
        <p className="text-xs text-inkmuted">{h.olderResults && "Older results · "}{h.snippet}</p>
      </article>)}
    </div>}
  </div>;
}
