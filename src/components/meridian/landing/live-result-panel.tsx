"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, FileText, Search, UserRound } from "lucide-react";
import { presentExcerpt } from "@/lib/research/excerpt";
import type { PreviewResult } from "@/lib/research-handoff";
import { MeridianLogo } from "./logo";

export default function LiveResultPanel({ result, busy, error, action }: {
  result: PreviewResult | null; busy: boolean; error: string; action: ReactNode;
}) {
  const [selection, setSelection] = useState<{ result: PreviewResult | null; index: number }>({ result: null, index: 0 });
  const selected = selection.result === result ? selection.index : 0;
  const people = result?.kind === "prospect" || result?.kind === "candidate" ? [result, ...(result.additional ?? []), ...(result.candidates ?? [])] : [];
  const active = people[selected] ?? people[0];
  const sample = !busy && !result && !error;
  return (
    <section className="meridian-live-panel" aria-label="Prospect research workspace">
      <div className="result-panel-header">
        <MeridianLogo size={22} />
        <span className="meridian-result-label">{sample ? "Example result" : "Live research"}</span>
      </div>
      <div className="result-panel-title"><Search size={16} aria-hidden /> Prospect research</div>
      <div aria-live="polite" aria-busy={busy} className="result-panel-body">
        {busy ? <div className="meridian-live-arrival">
          <h2>Searching public sources</h2>
          <p>Looking for named prospects and supporting evidence.</p>
          <div className="workspace-scan mt-4" aria-hidden="true" />
          <div className="meridian-result-skeleton mt-5" aria-hidden="true"><i /><i /><i /></div>
        </div> : error && !result ? <div className="meridian-live-arrival">
          <h2>Search could not complete</h2><p>{error}</p>
        </div> : result?.kind === "empty" ? <div className="meridian-live-arrival">
          <h2>No verified named match found</h2>
          <p>{result.explanation || "Try a narrower search or request a manually reviewed sample."}</p>{action}
        </div> : result?.kind === "source" ? <div>
          <h2>Closest public source</h2>
          <p>The search found relevant public evidence, but did not confirm a named person, role, and company together.</p>
          <div className="result-summary">
            <span className="result-section-label"><FileText size={15} aria-hidden /> Source excerpt</span>
            <p>{presentExcerpt(result.excerpt)}</p>
          </div>
          <a href={result.source.url} target="_blank" rel="noreferrer">{result.source.title || "Open source"} <ArrowUpRight size={14} /></a>
        </div> : <div className="meridian-live-arrival">
          {people.length > 1 && <div className="result-person-tabs" role="group" aria-label="Choose a prospect">
            {people.map((p, i) => <button key={p.name + p.company} type="button" aria-pressed={active === p} onClick={() => setSelection({ result, index: i })}>Prospect {i + 1}</button>)}
          </div>}
          <div className="result-person">
            <span className="meridian-result-avatar"><UserRound size={22} aria-hidden /></span>
            <div><h2>{active?.name ?? "Avery Shah"}</h2><p>{active?.role ?? "VP of Sales"} · {active?.company ?? "Example Studio"}</p></div>
          </div>
          {active?.kind === "candidate" && <p className="result-note"><strong>Promising prospect · needs verification</strong></p>}
          <div className="result-summary">
            <span className="result-section-label"><Check size={15} aria-hidden /> {sample ? "Example fit" : "Why this prospect"}</span>
            {active ? <ul>{active.fit.split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}</ul> : <p>Sales leader at a team expanding its account executive function.</p>}
          </div>
          <div className="result-summary">
            <span className="result-section-label"><FileText size={15} aria-hidden /> Suggested opener</span>
            <p>{active?.opener ?? (sample ? "How are you helping your new reps get ready for their first calls?" : "No opener available yet.")}</p>
          </div>
          <div className="result-summary"><span className="result-section-label">Evidence checklist</span><ul><li>Named person, role and company · source available</li>{active?.missing?.map((reason, i) => <li key={i}>Needs verification · {reason}</li>)}{active?.evidence?.map((e, i) => <li key={i}>Verified · <a href={e.url} target="_blank" rel="noreferrer">{e.quote}</a></li>)}</ul></div>
          <details className="result-evidence">
            <summary>Sources and evidence <ChevronDown size={16} aria-hidden /></summary>
            <div>
              <p>{active ? presentExcerpt(active.excerpt) : "We’re hiring three account executives to expand our sales team."}</p>
              {active && <a href={active.source.url} target="_blank" rel="noreferrer">{active.source.title || "Open source"} <ArrowUpRight size={14} /></a>}
              {active?.evidence?.map((e, i) => <div key={e.url + i}><p>{e.quote}</p><a href={e.url} target="_blank" rel="noreferrer">{e.title || "Open source"} <ArrowUpRight size={14} /></a></div>)}
              {sample && <small>Illustrative example</small>}
            </div>
          </details>
          {active && <p className="result-note">Review sources and confirm the current role before outreach.</p>}
          {result?.explanation && <p className="result-note">{result.explanation}</p>}
          {action}
        </div>}
      </div>
    </section>
  );
}
