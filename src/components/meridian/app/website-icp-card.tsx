"use client";

import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buyerIcpSchema, emptyBuyer, type BuyerIcp } from "@/lib/campaign-intelligence";
import { api } from "@/lib/client-api";

const tagGroups = [
  ["targetIndustries", "Industries"], ["targetRegions", "Regions"], ["targetTitles", "Buyer titles"],
  ["painPoints", "Pain points"], ["buyingSignals", "Keywords and signals"],
] as const;

function TagField({ label, values, onChange }: { label: string; values: string[]; onChange: (value: string[]) => void }) {
  const id = useId();
  const [input, setInput] = useState("");
  function add() {
    const tag = input.trim();
    if (!tag || values.length >= 10) return;
    if (!values.some((value) => value.toLowerCase() === tag.toLowerCase())) onChange([...values, tag]);
    setInput("");
  }
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {values.map((value, i) => (
          <Badge key={`${value}-${i}`} variant="outline" className="max-w-full gap-1 break-words">
            <span className="min-w-0 break-words">{value}</span>
            <button className="p-1" type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((_, index) => index !== i))}>×</button>
          </Badge>
        ))}
      </div>
      <div className="flex gap-2">
        <Input id={id} maxLength={110} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); add(); }
        }} />
        <Button type="button" variant="outline" onClick={add} disabled={!input.trim() || values.length >= 10}>Add</Button>
      </div>
    </div>
  );
}

export default function WebsiteIcpCard({ confirmed, onChange, onConfirm, onReview }: {
  confirmed: BuyerIcp | null; onChange: (value: BuyerIcp | null) => void;
  onConfirm: (value: BuyerIcp) => void; onReview: (pending: boolean) => void;
}) {
  const id = useId();
  const [website, setWebsite] = useState(confirmed?.website ?? "");
  const [draft, setDraft] = useState<BuyerIcp | null>(confirmed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = (value: BuyerIcp) => { setDraft(value); onChange(null); onReview(true); };

  async function analyze() {
    if (busy || !website.trim()) return;
    setBusy(true); setError(""); onReview(true); onChange(null);
    try { update((await api.websiteIcp(website.trim())).icp); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not read that website."); setDraft(emptyBuyer); }
    finally { setBusy(false); }
  }
  function confirm() {
    const parsed = buyerIcpSchema.safeParse(draft);
    if (!parsed.success) { setError("Describe what you sell before confirming this ICP."); return; }
    setError(""); onReview(false); onConfirm(parsed.data);
  }

  return (
    <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-label="Website to ICP">
      <Label htmlFor={id}>Paste your website</Label>
      <p className="my-2 text-sm text-inkmuted">Start with public pages from your website, or enter an ideal customer profile yourself.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id={id} inputMode="url" placeholder="example.com" maxLength={400} value={website} disabled={busy} onChange={(event) => setWebsite(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); void analyze(); }
        }} />
        <Button type="button" onClick={() => void analyze()} disabled={busy || !website.trim()}>{busy ? "Reading website…" : "Analyze website"}</Button>
        {!draft && <Button type="button" variant="outline" disabled={busy} onClick={() => update(emptyBuyer)}>Enter ICP manually</Button>}
      </div>
      {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
      {draft && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <p className="text-sm font-medium">{confirmed ? "ICP confirmed" : "Review and edit this ICP before saving"}</p>
          {draft.olderResults ? <p>Using older results. Please check the details.</p> :
            draft.analysisMode === "partial" ? <p>We couldn’t read enough of this site. Fill in what you sell or continue with existing targeting.</p> :
            draft.usingBackup && <p>Using a backup source.</p>}
          {draft.analysisMode === "website-text" && (
            <p role="status" className="text-xs text-inkmuted">This draft was extracted from website text. Review the suggested buyer fields before confirming.</p>
          )}
          {draft.sources.length > 0 && (
            <p className="break-words text-xs text-inkmuted">Suggested from public pages. Buyer assumptions are unverified until reviewed.{" "}
              {draft.sources.map((source, i) => <a key={source} href={source} target="_blank" rel="noreferrer" className="mr-2 text-gold underline">Source {i + 1}</a>)}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm">What you sell
              <Input maxLength={350} value={draft.productSummary} onChange={(event) => update({ ...draft, productSummary: event.target.value })} disabled={busy} />
            </label>
            <label className="grid gap-2 text-sm">Buyer company size
              <Input maxLength={110} value={draft.companySize} onChange={(event) => update({ ...draft, companySize: event.target.value })} disabled={busy} />
            </label>
            {tagGroups.map(([key, label]) => <TagField key={key} label={label} values={draft[key]} onChange={(value) => update({ ...draft, [key]: value })} />)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={confirm} disabled={busy || !!confirmed}>Confirm ICP</Button>
            {!confirmed && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setDraft(null); setError(""); onReview(false); onChange(null); }}>Continue with existing targeting fields</Button>}
          </div>
        </div>
      )}
    </section>
  );
}
