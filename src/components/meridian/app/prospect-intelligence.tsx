"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { outcomeLabels, outcomes, relevantHeadline, recentLeadSignal, rejectionReasons } from "@/lib/campaign-intelligence";
import { hostOf, safePublicUrl, type LedgerItem } from "@/lib/prospect-view";
import type { ProspectDto, ProspectPatch } from "@/lib/client-api";
import { SourceLedgerRow } from "./source-ledger";

export function ProspectSignal({ prospect, dense = false }: { prospect: Pick<ProspectDto, "recentSignal"|"name"|"company">; dense?: boolean }) {
  const signal = recentLeadSignal(prospect.recentSignal);
  if (!signal || !relevantHeadline(signal.headline,prospect)) return null;
  const href = safePublicUrl(signal.url) ?? undefined;
  const item: LedgerItem = {
    id: "signal",
    status: "observed",
    claim: signal.headline,
    href,
    host: hostOf(href),
    date: signal.date,
  };
  if (dense) {
    return (
      <ul className="min-w-0" aria-label="Recent signal">
        <SourceLedgerRow item={item} dense />
      </ul>
    );
  }
  return (
    <ul className="mt-2 overflow-hidden rounded-lg border border-line bg-bg2/50" aria-label="Recent signal">
      <SourceLedgerRow item={item} compact />
    </ul>
  );
}

export function ProspectTargetEvidence({ prospect }: { prospect: Pick<ProspectDto,"targetAccountEvidence"> }) {
  const evidence = prospect.targetAccountEvidence;
  if (!evidence) return null;
  return (
    <details key={evidence.reason} className="my-3 space-y-1 break-words rounded-lg border border-line p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Target account evidence</summary>
      <p>{evidence.fit}/100 fit · {evidence.confidence} confidence · {evidence.reason}</p>
      <p>{evidence.sources.map((url, i) => <a key={url} href={url} target="_blank" rel="noreferrer" className="mr-3 underline">Source {i + 1}</a>)}</p>
      {[evidence.email, evidence.phone].filter((contact) => contact !== null).map((contact) => (
        <p key={contact.value}><a href={contact.url} target="_blank" rel="noreferrer" className="underline">{contact.value}</a> · {contact.verification} when found</p>
      ))}
    </details>
  );
}

export function ProspectOutcome({ prospect, onUpdate, disabled, compact = false }: {
  prospect: Pick<ProspectDto, "outcome" | "outcomeReason" | "status">;
  disabled?: boolean; compact?: boolean; onUpdate: (patch: ProspectPatch) => Promise<void>;
}) {
  const [reason, setReason] = useState<ProspectDto["outcomeReason"]>(prospect.outcomeReason);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const blocked = busy || disabled || prospect.status === "researching";
  async function save(outcome: NonNullable<ProspectDto["outcome"]> | null) {
    if (blocked) return;
    setBusy(true); setError(""); setSaved(false);
    try { await onUpdate({ outcome, outcomeReason: outcome === "not_a_fit" ? reason ?? null : null }); setSaved(true); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save the outcome."); }
    finally { setBusy(false); }
  }
  return (
    <div className="mt-2 min-w-0 space-y-2 text-xs">
      {!compact && <label className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Lead outcome</span>
        <select className="min-h-11 max-w-full rounded-md border border-line bg-popover px-2 py-1.5 text-base sm:text-sm" disabled={blocked} value={prospect.outcome ?? ""}
          onChange={(event) => void save((event.target.value || null) as NonNullable<ProspectDto["outcome"]> | null)}>
          <option value="">No outcome yet</option>
          {outcomes.map((outcome) => <option key={outcome} value={outcome}>{outcomeLabels[outcome]}</option>)}
        </select>
      </label>}
      {compact && prospect.outcome && <p>{outcomeLabels[prospect.outcome]}{prospect.outcomeReason ? ` · ${prospect.outcomeReason}` : ""}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {prospect.outcome !== "not_a_fit" ? <Button type="button" size="sm" variant="outline" disabled={blocked} onClick={() => void save("not_a_fit")}>Not a fit</Button>
          : <Button type="button" size="sm" variant="outline" disabled={blocked} onClick={() => void save(null)}>Return to call list</Button>}
        <label className="min-w-0">
          <span className="sr-only">Optional Not a fit reason</span>
          <select className="max-w-full rounded-md border border-line bg-popover px-2 py-1.5" disabled={blocked} value={reason ?? ""}
            onChange={(event) => setReason((event.target.value || null) as ProspectDto["outcomeReason"])}>
            <option value="">Optional reason</option>
            {rejectionReasons.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        {prospect.outcome === "not_a_fit" && reason !== prospect.outcomeReason && (
          <Button type="button" size="sm" variant="ghost" disabled={blocked} onClick={() => void save("not_a_fit")}>Save reason</Button>
        )}
      </div>
      {saved && <p role="status" className="text-inkmuted">Outcome saved.</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
  );
}
