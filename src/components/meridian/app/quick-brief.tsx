"use client";

import { type ReactNode } from "react";
import { CopyButton } from "./ui-bits";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { resolveSignal } from "@/lib/brief-script";
import type { ResearchBrief } from "@/lib/types";
import type { ProspectDto } from "@/lib/client-api";

export type BriefPerson = Pick<ProspectDto,"id"|"name"|"score"|"email"|"briefJson"|"recentSignal"|"targetAccountEvidence"|"evidence">;

function shortLine(value: string, limit = 160) {
  const text = value.replace(/https?:\/\/\S+/g, "").replace(/[*#_`]+/g, "").replace(/\s+/g, " ").trim();
  const first = text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
  // Keep complete sentences. Cutting a qualification can reverse the meaning.
  return first.length <= limit ? first : "";
}

export default function QuickBrief({person,brief,children,sources,actions,showScore}:{
  person: BriefPerson; brief: ResearchBrief; children: ReactNode; sources: ReactNode; actions?: ReactNode; showScore?: boolean;
}) {
  const signal=resolveSignal(brief,person.recentSignal);
  const urls=new Set(brief.sources?.map(s=>s.url));
  const links:string[]=[];
  function reference(url?:string|null) {
    const href=safePublicUrl(url);
    if(!href)return null;
    if(!links.includes(href))links.push(href);
    const n=links.indexOf(href)+1;
    return <a className="qb-ref" href={href} target="_blank" rel="noreferrer" aria-label={"Source "+n+" from "+hostOf(href)} title={hostOf(href) || "Open source"}>[{n}]</a>;
  }
  function citation(field:string) {
    return brief.claimCitations?.[field]?.flatMap(c=>c.sourceUrls).find(u=>urls.has(u));
  }
  const used=new Set([signal?.headline.toLowerCase()]);
  function unique(text:string) {
    const key=text.toLowerCase();
    if(!text||used.has(key))return false;
    used.add(key);
    return true;
  }
  const timing=signal&&safePublicUrl(signal.url)?<>{signal.headline} · {signal.date} {reference(signal.url)}</>:null;
  const fitUrl=citation("scoreReasoning");
  const fit=fitUrl?shortLine(brief.scoreReasoning):"";
  const fitLine=unique(fit)?<>{fit} {reference(fitUrl)}</>:null;
  const facts=brief.accountFacts.map((fact,i)=>({text:shortLine(fact,130),url:citation("accountFacts."+i)}))
    .filter(f=>f.url&&unique(f.text)).slice(0,2);
  const company=facts.map(f=><span key={f.text}>{f.text} {reference(f.url)} </span>);
  const candidate=brief.callOpeners.findIndex((o,i)=>o.text.trim()&&o.text.length<=220&&citation("callOpeners."+i));
  const question=brief.questionsToAsk?.find(q=>q.trim().endsWith("?")&&q.length<=150);
  const opener=candidate>=0?brief.callOpeners[candidate].text:question||"What is your team focused on this quarter, and where are you seeing the most friction?";
  return <div className="qb">
    <div className="qb-label">Quick brief {showScore&&<span>Fit {brief.score}/100</span>}</div>
    {brief.generationMode==="evidence-only"&&<p>Preliminary evidence only. Verify before using.</p>}
    {(brief.olderResults||brief.usingBackup||!urls.size||brief.constraintCheck?.verified===false)&&
      <p className="qb-warning">{!urls.size?"No linked research sources. ":brief.olderResults?"Older research. ":brief.usingBackup?"Backup source. ":""}Check fit and timing before outreach.</p>}
    <div className="qb-row"><strong>Why now</strong><div>{timing?<mark>{timing}</mark>:"No recent signal found."}</div></div>
    <div className="qb-row"><strong>Fit</strong><div>{fitLine||"Confirm the match before calling."}</div></div>
    {company.length>0&&<div className="qb-row"><strong>Company</strong><div>{company}</div></div>}
    <div className="qb-opener"><div><strong>Suggested opener</strong><CopyButton text={opener} label="opener"/></div>
      <div>{opener} {candidate>=0&&reference(citation("callOpeners."+candidate))}</div></div>
    {actions}
    <details>
      <summary>Full research</summary>
      <div className="qb-full">{children}</div>
    </details>
    <details>
      <summary>Research sources{urls.size?" ("+urls.size+")":""}</summary>
      <div className="qb-full">{sources}</div>
    </details>
  </div>;
}
