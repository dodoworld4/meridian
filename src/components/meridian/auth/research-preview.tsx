"use client";

import { EvidenceText } from "@/components/meridian/evidence-text";
import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUpRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

import { presentExcerpt } from "@/lib/research/excerpt";
import { keepResearchHandoff, type PreviewResult } from "@/lib/research-handoff";

type Preview = PreviewResult & { token: string; expiresAt: number };

type PreviewLayout = (parts: {
  form: ReactNode;
  result: PreviewResult | null;
  busy: boolean;
  error: string;
  action: ReactNode;
}) => ReactNode;

export default function ResearchPreview({ onContinue, signedIn, previewLayout, examples }: {
  onContinue: () => void;
  signedIn: boolean;
  previewLayout?: PreviewLayout;
  examples?: ReadonlyArray<{ label: string; brief: string }>;
}) {
  const [brief, setBrief] = useState("");
  const [useTargeting, setUseTargeting] = useState(false);
  const [targeting, setTargeting] = useState({ role: "", location: "", industry: "", size: "any", hiring: false });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Preview | null>(null);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (brief.trim().length < 20) {
      setError("Add a little more detail about what you sell and who buys it.");
      return;
    }
    setBusy(true);
    setResult(null);
    setError("");
    try {
      const response = await fetch("/api/research-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, single: !previewLayout, targeting: useTargeting ? targeting : undefined }),
        signal: AbortSignal.timeout(54_000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not run the preview.");
      setResult(data as Preview);
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "TimeoutError"
        ? "The preview took too long. Please try again."
        : cause instanceof Error ? cause.message : "Could not run the preview.");
    } finally {
      setBusy(false);
    }
  }

  const searchForm = (
    <>
      <form onSubmit={submit} className="mt-5 rounded-xl border border-goldline bg-panel p-3.5 shadow-xl sm:p-4">
        <label className="block text-sm font-medium" htmlFor="preview-buyer-brief">What are you selling, and who buys it?</label>
        <textarea id="preview-buyer-brief" className="mt-2 min-h-24 w-full resize-y rounded-md border border-line bg-bg2 p-3 text-sm text-ink"
          name="brief" minLength={20} maxLength={360} required value={brief} disabled={busy} onChange={(event) => { setBrief(event.target.value); setResult(null); setError(""); }}
          placeholder="I sell sales onboarding software to VPs of Sales at B2B SaaS companies that are hiring." aria-describedby="preview-privacy" />
        <p id="preview-privacy" className="mt-1.5 text-xs text-inkmuted">Use business context you’re comfortable sending to public search.</p>
        {examples && (
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Example buyer briefs">
            <span className="text-xs font-medium text-inkmuted">Try an example</span>
            {examples.map((example) => (
              <button key={example.label} type="button" disabled={busy}
                className="rounded-full border border-line bg-bg2 px-2.5 py-1 text-xs text-ink transition-colors hover:border-goldline hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => { setBrief(example.brief); setResult(null); setError(""); }}>
                {example.label}
              </button>
            ))}
          </div>
        )}
        <fieldset disabled={busy} className="mt-4 rounded-lg border border-line p-3">
          <legend className="text-sm font-semibold">Targeting</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useTargeting} onChange={e => { setUseTargeting(e.target.checked); setResult(null); }} />Set buyer filters</label>
          {useTargeting && <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <p className="col-span-full text-xs text-inkmuted">These filters replace the targeting in your description. Leave hiring unchecked to search regardless of hiring activity.</p>
            {(["role", "location", "industry"] as const).map(key => <label key={key} className="text-sm capitalize">{key}{key === "industry" ? " (optional)" : ""}<input className="mt-1 block w-full rounded border border-line bg-bg2 p-2 text-ink" required={key !== "industry"} maxLength={80} value={targeting[key]} onChange={e => { setTargeting({ ...targeting, [key]: e.target.value }); setResult(null); }} /></label>)}
            <label className="text-sm">Employees<select className="mt-1 block w-full rounded border border-line bg-bg2 p-2 text-ink" value={targeting.size} onChange={e => { setTargeting({ ...targeting, size: e.target.value }); setResult(null); }}><option value="any">Any size</option><option value="50-200">50–200</option><option value="200-1000">200–1,000</option><option value="1000-5000">1,000–5,000</option></select></label>
            <label className="col-span-full flex items-center gap-2 text-sm"><input type="checkbox" checked={targeting.hiring} onChange={e => { setTargeting({ ...targeting, hiring: e.target.checked }); setResult(null); }} />Require recent hiring evidence</label>
          </div>}
        </fieldset>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy}><Search size={16} aria-hidden="true" /> {busy ? "Searching public sources…" : previewLayout ? "Find up to 3 prospects" : "Find a prospect"}</Button>
          {!previewLayout && <button type="button" className="inline-flex items-center gap-1.5 text-sm text-gold underline underline-offset-4 lg:hidden" onClick={onContinue}>Skip to account form <ArrowDown size={13} aria-hidden="true" /></button>}
        </div>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-ink">{error}</p>}
    </>
  );
  const continueAction = result?.kind === "prospect" ? (
    <Button type="button" className="mt-4" onClick={() => {
          try {
            if (!result) return;
            const { token, expiresAt, ...preview } = result;
            keepResearchHandoff({ brief, result: preview, token, expiresAt });
            onContinue();
          } catch {
            setError("Allow session storage in this browser to carry your preview into the workspace.");
          }
        }}>{signedIn ? "Continue in workspace" : "Keep this search and continue"}</Button>
  ) : result ? <a href="/research/managed#managed-form" className="mt-4 inline-block text-gold underline">Request three manually reviewed prospects</a> : null;

  if (previewLayout) return previewLayout({ form: searchForm, result, busy, error, action: continueAction });

  return (
    <section aria-labelledby="preview-heading" className="w-full max-w-[36rem]">
      <h2 id="preview-heading" className="font-serif text-3xl tracking-tight text-ink sm:text-4xl">Try prospect research</h2>
      <p className="mt-2 text-sm leading-relaxed text-inkmuted">Describe your offer and buyer. Meridian will search public sources and show a small preview.</p>
      {searchForm}
      {busy && <p role="status" className="mt-4 text-sm text-inkmuted">Looking for a named match and source evidence.</p>}
      {result && <div aria-live="polite" className="mt-4 rounded-xl border border-line bg-panel p-4">
        {result.kind === "empty" ? <p className="text-sm text-inkmuted">{result.explanation || "No verified named match found. Try a narrower search or request a managed sample."}</p> : (
          <>
            {result.kind === "prospect" ? (
              <><h3 className="text-lg font-semibold text-ink">{result.name}</h3>
              <p className="text-sm text-inkmuted">{result.role} · {result.company}</p>
              <p className="mt-3 text-xs font-medium text-gold">Possible fit</p><p className="mt-1 text-sm text-ink">{result.fit}</p></>
            ) : (
              <><h3 className="font-semibold text-ink">Closest public source</h3>
              <p className="mt-1 text-xs text-inkmuted">The search found relevant public evidence, but did not confirm a named person, role, and company together.</p></>
            )}
            {result.kind === "prospect" && result.opener && <p className="mt-3 text-sm text-ink">Suggested opener: {result.opener}</p>}
            <details key={result.source.url} className="mt-3"><summary className="cursor-pointer text-sm font-medium">Research source</summary>
            <blockquote className="mt-3 border-l-2 border-goldline pl-3 text-sm leading-relaxed text-inkmuted"><EvidenceText>{presentExcerpt(result.excerpt)}</EvidenceText></blockquote>
            <a href={result.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-gold underline underline-offset-4">
              {result.source.title || "Open source"} <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
            </a></details>
            
          </>
        )}
        {result.kind !== "empty" && result.explanation && <p className="mt-3 text-sm text-inkmuted">{result.explanation}</p>}
        {continueAction}
        {!signedIn && result.kind === "prospect" && <p className="mt-2 text-xs text-inkmuted">Sign in or create an account in this tab to pick up here.</p>}
      </div>}
    </section>
  );
}
