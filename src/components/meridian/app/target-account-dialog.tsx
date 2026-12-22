"use client";

import JobItems from "./job-items";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type CampaignJobDto } from "@/lib/client-api";
import type { TargetCandidate } from "@/lib/campaign-intelligence";

export default function TargetAccountDialog({ campaignId, open, onOpenChange, onAdded }: {
  campaignId: string; open: boolean; onOpenChange: (open: boolean) => void; onAdded: () => void;
}) {
  const inputId = useId();
  const [website, setWebsite] = useState("");
  const [result, setResult] = useState<{ runId: string | null; candidates: TargetCandidate[] } | null>(null);
  const [job, setJob] = useState<CampaignJobDto | null>(null);
  const active = job?.status === "queued" || job?.status === "running";
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState<"search" | "add" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!open || busy || (job && !active)) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const data = await api.targetStatus(campaignId);
        if (!alive || !data.job) return;
        setJob(data.job);
        setWebsite(value => value || data.job?.targetUrl || "");
        if (!["queued", "running"].includes(data.job.status)) {
          if (data.runId) setResult(data);
          return;
        }
      } catch { /* Poll again after a temporary connection error. */ }
      if (alive) timer = setTimeout(check, 3500);
    }
    void check();
    return () => { alive = false; clearTimeout(timer); };
  }, [open, campaignId, busy, job?.id, active]);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (busy || !website.trim()) return;
    setBusy("search"); setError(""); setNotice(""); setResult(null); setSelected([]);
    try { setJob((await api.targetAccount(campaignId, website.trim())).job); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not research this account."); }
    finally { setBusy(null); }
  }
  async function add() {
    if (busy || !result?.runId || !selected.length) return;
    setBusy("add"); setError(""); setNotice("");
    try {
      const { inserted, duplicates } = await api.addTargetCandidates(campaignId, result.runId, selected);
      setNotice(`${inserted} added to the campaign${duplicates ? ` · ${duplicates} already present` : ""}.`);
      setSelected([]);
      onAdded();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add those prospects."); }
    finally { setBusy(null); }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto bg-popover sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Research a target account</DialogTitle>
          <DialogDescription>Find people at one company who match this campaign. Select who to add as new leads.</DialogDescription>
        </DialogHeader>
        <form onSubmit={search} className="grid gap-2">
          <Label htmlFor={inputId}>Target company website</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id={inputId} required inputMode="url" maxLength={400} value={website} placeholder="example.com" disabled={!!busy} onChange={(event) => setWebsite(event.target.value)} />
            <Button type="submit" disabled={!!busy || active}>{active || busy === "search" ? "Searching public sources…" : "Find prospects"}</Button>
          </div>
        </form>
        {job && <JobItems campaignId={campaignId} job={job} onRetry={setJob} />}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {result && !result.candidates.length && <p role="status" className="text-sm text-inkmuted">No named prospects could be supported by public sources for this account and ICP.</p>}
        {result?.candidates.map((candidate) => (
          <article key={candidate.id} className="flex min-w-0 gap-3 rounded-xl border border-line p-3">
            <Checkbox checked={selected.includes(candidate.id)} disabled={!!busy}
              aria-label={`Select ${candidate.name}`}
              onCheckedChange={(checked) => setSelected((ids) => checked ? [...ids, candidate.id] : ids.filter((id) => id !== candidate.id))} />
            <div className="min-w-0 space-y-1 break-words text-sm">
              <p className="font-semibold">{candidate.name}</p>
              <p className="text-inkmuted">{candidate.title} · {candidate.company}</p>
              <p className="tabular-nums">{candidate.fit}/100 ICP fit · {candidate.confidence} confidence</p>
              <p>{candidate.reason}</p>
              <p>{candidate.sources.map((url, i) => <a key={url} href={url} target="_blank" rel="noreferrer" className="mr-3 text-gold underline">Source {i + 1}</a>)}</p>
              {[candidate.email, candidate.phone].filter((value) => value !== null).map((contact) => (
                <p key={contact.value}><a href={contact.url} target="_blank" rel="noreferrer" className="underline">{contact.value}</a> · {contact.verification}</p>
              ))}
            </div>
          </article>
        ))}
        {!!result?.candidates.length && <Button type="button" onClick={() => void add()} disabled={!!busy || !selected.length}>{busy === "add" ? "Adding…" : `Add to campaign (${selected.length})`}</Button>}
      </DialogContent>
    </Dialog>
  );
}
