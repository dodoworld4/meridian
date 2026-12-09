"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { clearResearchHandoff, readResearchHandoff, type ResearchHandoff } from "@/lib/research-handoff";

export default function ResearchHandoffCard({ navigate }: { navigate: (hash: string) => void }) {
  const [draft, setDraft] = useState<ResearchHandoff | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setDraft(readResearchHandoff()); }, []);
  if (!draft) return null;
  const { brief, result, token } = draft;

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/campaigns/from-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this search.");
      clearResearchHandoff();
      setDraft(null);
      navigate("#/app/campaigns/" + data.campaign.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this search.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="resume-search-heading" className="mb-6 rounded-2xl border border-goldline bg-panel p-5 sm:p-6">
      <h2 id="resume-search-heading" className="text-xl font-semibold">Pick up your prospect search</h2>
      <p className="mt-2 text-sm text-inkmuted">{brief}</p>
      {result.kind === "prospect" && <p className="mt-3 text-sm font-medium">{result.name} · {result.role} · {result.company}</p>}
      {result.kind !== "empty" && (
        <a className="mt-2 inline-block text-sm text-gold underline" href={result.source.url} target="_blank" rel="noreferrer">
          {result.source.title || "Open research source"}
        </a>
      )}
      <p className="mt-3 text-sm text-inkmuted">Save this search as a campaign to source more prospects and draft outreach.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => void save()} disabled={busy}>{busy ? "Saving campaign…" : "Save and open campaign"}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => { clearResearchHandoff(); setDraft(null); }}>Dismiss</Button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-ink">{error}</p>}
    </section>
  );
}
