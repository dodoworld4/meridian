"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProspectDto, ProspectPatch } from "@/lib/client-api";

export function CallWorkspace({ prospect, disabled, onUpdate }: {
  prospect: ProspectDto; disabled: boolean; onUpdate: (patch: ProspectPatch) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [result, setResult] = useState("connected");
  const [follow, setFollow] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      await onUpdate({ callNote: note.trim(), callResult: result, ...(follow && { followUpAt: new Date(follow).toISOString() }) });
      setNote(""); setFollow(""); setMessage("Call recorded.");
    } catch { setMessage("Could not save the call. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-line bg-panel p-5">
    <h2 className="font-semibold">Call notes and follow-up</h2>
    {prospect.followUpAt && <p className="mt-2 text-sm text-gold">Follow-up scheduled for {new Date(prospect.followUpAt).toLocaleString()}</p>}
    <form className="mt-3 space-y-3" onSubmit={save}>
      <label className="grid gap-1 text-sm">Call outcome
        <select className="rounded-md border border-line bg-popover p-2" value={result} onChange={e => setResult(e.target.value)}>
          {[["connected","Connected"],["no_answer","No answer"],["voicemail","Voicemail"],["follow_up","Follow up"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Call notes
        <textarea className="min-h-20 rounded-md border border-line bg-bgbg p-2" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="What did you learn?" />
      </label>
      <label className="grid gap-1 text-sm">Schedule follow-up (your local time)
        <Input type="datetime-local" value={follow} onChange={e => setFollow(e.target.value)} required={result === "follow_up"} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={disabled || busy} type="submit">{busy ? "Saving…" : "Record call"}</Button>
        {prospect.followUpAt && <Button type="button" variant="outline" disabled={disabled || busy} onClick={async () => {
          setBusy(true);
          try { await onUpdate({ followUpAt: null }); setMessage("Follow-up cleared."); }
          catch { setMessage("Could not clear follow-up."); } finally { setBusy(false); }
        }}>Clear follow-up</Button>}
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  </section>;
}
