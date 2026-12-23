"use client";

import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "./ui-bits";
import { api, type OutreachDto } from "@/lib/client-api";

function activeDraft(rows: OutreachDto[], prospectId: string) {
  return rows.find((row) => row.prospectId === prospectId && row.status !== "archived") ?? null;
}

export function BriefEmailEditor({ campaignId, prospectId, suggestion, canGenerate, onChanged }: {
  campaignId: string;
  prospectId: string;
  suggestion?: { subject: string; body: string };
  canGenerate: boolean;
  onChanged?: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<OutreachDto | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const editable = draft && (draft.status === "pending" || draft.status === "approved");

  useEffect(() => {
    let active = true;
    api.listOutreach(campaignId).then(({ outreach }) => {
      if (!active) return;
      const current = activeDraft(outreach, prospectId);
      setDraft(current);
      setSubject(current?.subject ?? "");
      setBody(current?.body ?? "");
      setLoaded(true);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load the campaign draft.");
    });
    return () => { active = false; };
  }, [campaignId, prospectId, loadAttempt]);

  async function generate() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { outreach } = await api.generateOutreach(campaignId, [prospectId], true);
      const created = activeDraft(outreach, prospectId);
      if (!created) throw new Error("The draft could not be loaded. Reopen the brief to refresh it.");
      setDraft(created);
      setSubject(created.subject);
      setBody(created.body);
      setMessage("Draft created. Review it against the evidence before using it.");
      onChanged?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create a draft.");
      setLoadAttempt((attempt) => attempt + 1);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!draft || !editable || !subject.trim() || !body.trim()) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { outreach } = await api.patchOutreach(draft.id, "edit", { subject: subject.trim(), body: body.trim() });
      setDraft(outreach);
      setSubject(outreach.subject);
      setBody(outreach.body);
      setMessage("Draft saved to the campaign.");
      onChanged?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your edits.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3" aria-busy={busy || (!loaded && !error)}>
      <p className="text-sm text-inkmuted">Check the sources while you write. Saved edits appear in the campaign’s Email drafts tab.</p>
      {!loaded && !error && <p role="status" className="text-sm text-inkmuted">Loading campaign draft…</p>}
      {!draft && suggestion?.subject && suggestion.body && (
        <div className="space-y-2 rounded-lg border border-line bg-bg2 p-3">
          <p className="text-xs font-medium text-inkmuted">Suggested email from the brief</p>
          <p className="break-words text-sm font-medium">{suggestion.subject}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-inkmuted">{suggestion.body}</p>
          <CopyButton label="suggested email" text={`Subject: ${suggestion.subject}\n\n${suggestion.body}`} onCopied={() => void api.trackEvent("draft_copied", { prospect_id: prospectId, campaign_id: campaignId, kind: "suggested" })} />
        </div>
      )}
      {loaded && !draft && canGenerate && <Button size="sm" disabled={busy} onClick={() => void generate()}>{busy ? "Creating…" : "Create email draft"}</Button>}
      {loaded && !draft && !canGenerate && <p className="text-sm text-inkmuted">Research this lead before creating a campaign draft.</p>}
      {draft && (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <div className="space-y-1">
            <label htmlFor={id + "-subject"} className="text-sm font-medium">Subject</label>
            <Input id={id + "-subject"} value={subject} onChange={(event) => setSubject(event.target.value)} readOnly={!editable || busy} maxLength={200} className="min-h-11" />
          </div>
          <div className="space-y-1">
            <label htmlFor={id + "-body"} className="text-sm font-medium">Message</label>
            <Textarea id={id + "-body"} value={body} onChange={(event) => setBody(event.target.value)} readOnly={!editable || busy} maxLength={8000} className="min-h-36 text-base sm:min-h-52 sm:text-sm" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editable && <Button type="submit" className="min-h-11" disabled={busy || !subject.trim() || !body.trim() || (subject === draft.subject && body === draft.body)}>{busy ? "Saving…" : "Save draft"}</Button>}
            <CopyButton label="email" text={`Subject: ${subject}\n\n${body}`} onCopied={() => void api.trackEvent("draft_copied", { prospect_id: prospectId, campaign_id: campaignId, kind: "draft" })} />
          </div>
        </form>
      )}
      {message && <p role="status" className="text-sm text-inkmuted">{message}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!loaded && error && <Button size="sm" variant="outline" onClick={() => { setError(""); setLoadAttempt((attempt) => attempt + 1); }}>Retry loading draft</Button>}
    </div>
  );
}
