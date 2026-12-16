import { EvidenceText } from "@/components/meridian/evidence-text";
import type { ReactNode } from "react";
import { ArrowUpRight, FileText, Link2, Search, UserRound } from "lucide-react";
import type { PreviewResult } from "@/lib/research-handoff";
import { MeridianLogo } from "./logo";

export default function LiveResultPanel({ result, busy, error, action }: {
  result: PreviewResult | null;
  busy: boolean;
  error: string;
  action: ReactNode;
}) {
  const sample = !busy && !result && !error;

  return (
    <section className="meridian-live-panel" aria-label="Prospect research workspace">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <MeridianLogo size={22} />
        <span className="meridian-result-label">{sample ? "Sample prospect" : "Live research"}</span>
      </div>
      <div className="flex items-center gap-2 border-b border-line bg-bg2 px-4 py-3 text-sm font-semibold sm:px-6">
        <Search size={16} aria-hidden /> Prospect research
      </div>
      <div aria-live="polite" aria-busy={busy} className="p-4 sm:p-6">
        {busy ? (
          <div className="meridian-live-arrival">
            <h2 className="text-xl font-semibold">Searching public sources</h2>
            <p className="mt-2 text-sm text-inkmuted">Looking for a named prospect and evidence of a fit.</p>
            <div className="workspace-scan mt-4" aria-hidden="true" />
            <div className="meridian-result-skeleton mt-5" aria-hidden="true"><i /><i /><i /></div>
          </div>
        ) : error && !result ? (
          <div className="meridian-live-arrival">
            <h2 className="text-xl font-semibold">Search could not complete</h2>
            <p className="mt-2 text-base text-inkmuted">{error}</p>
          </div>
        ) : result?.kind === "empty" ? (
          <div className="meridian-live-arrival">
            <h2 className="text-xl font-semibold">No verified named match found</h2>
            <p className="mt-2 text-sm text-inkmuted">We could not confirm a person against your brief. We won’t substitute an article for a prospect. Narrow your search or request a manually reviewed sample.</p>
            {action}
          </div>
        ) : (
          <div key={result?.kind === "prospect" ? result.name : result?.kind ?? "sample"} className="meridian-live-arrival">
            {result?.kind === "source" ? (
              <>
                <h2 className="text-xl font-semibold">Relevant public source</h2>
                <p className="mt-1 text-sm text-inkmuted">The search found evidence but did not confirm a named match.</p>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <span className="meridian-result-avatar"><UserRound size={22} aria-hidden /></span>
                <div className="min-w-0">
                  <h2 className="break-words text-2xl font-semibold tracking-tight">{result?.name ?? "Avery Shah"}</h2>
                  <p className="mt-1 break-words text-sm text-inkmuted">{result ? result.role + " · " + result.company : "VP of Sales · Example Studio"}</p>
                </div>
              </div>
            )}
            <div className="meridian-result-block mt-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><Link2 size={16} aria-hidden /> {sample ? "Sample source excerpt" : "Public evidence"}</h3>
              <blockquote className="mt-2 break-words border-l-2 pl-3 text-base leading-relaxed text-inkmuted"><EvidenceText>{result?.excerpt ?? "We're hiring three account executives to expand our sales team."}</EvidenceText></blockquote>
              {result && <a className="meridian-result-source mt-3 inline-flex items-center gap-1.5 break-words text-sm font-semibold underline underline-offset-4" href={result.source.url} target="_blank" rel="noreferrer">{result.source.title || "Open source"} <ArrowUpRight size={14} className="shrink-0" aria-hidden /></a>}
              {sample && <p className="mt-2 text-xs text-inkmuted">Example Studio careers page · Illustrative</p>}
            </div>
            {result?.kind === "prospect" && <div className="meridian-result-block mt-3">
              <h3 className="text-sm font-semibold">Possible fit</h3>
              <p className="mt-2 break-words text-base leading-relaxed text-inkmuted">{result.fit}</p>
            </div>}
            {result?.kind === "prospect" && result.evidence?.map(e => <div key={e.url} className="meridian-result-block mt-3"><h3 className="text-sm font-semibold">Qualification evidence</h3><p className="mt-2 text-sm text-inkmuted">{e.quote}</p><a href={e.url} target="_blank" rel="noreferrer" className="text-sm text-gold underline">{e.title || e.url}</a></div>)}
            {result?.kind === "prospect" && result.opener && <div className="meridian-result-block mt-3"><h3 className="text-sm font-semibold">Suggested opener · review before sending</h3><p className="mt-2 text-sm text-inkmuted">{result.opener}</p></div>}
            {result?.kind === "prospect" && <p className="mt-3 text-xs text-inkmuted">AI-selected match. Verify the current role and timing against the source before reaching out.</p>}
            {sample && <div className="meridian-result-block mt-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText size={16} aria-hidden /> Sample draft opener</h3>
              <p className="mt-2 text-base leading-relaxed text-inkmuted">Hi Avery, I saw you’re hiring three account executives. How are you helping new reps get ready for their first calls?</p>
            </div>}
            {action}
          </div>
        )}
      </div>
    </section>
  );
}
