"use client";

import type { ReactNode } from "react";
import { CopyButton } from "./ui-bits";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { resolveSignal } from "@/lib/brief-script";
import { callPlan } from "@/lib/call-plan";
import type { ResearchBrief } from "@/lib/types";
import type { ProspectDto } from "@/lib/client-api";

export type BriefPerson = Pick<ProspectDto,"id"|"name"|"sellerOffer"|"score"|"email"|"briefJson"|"recentSignal"|"targetAccountEvidence"|"evidence">;

const topics: Record<string,string> = {
  whyCallNow:"Reason to call", recentSignal:"Timing", scoreReasoning:"Fit", accountFacts:"Company",
  callOpeners:"Opener", pitchAngle:"Offer fit", objections:"Objections", questionsToAsk:"Questions",
  triggerEvents:"Timing", intentHook:"Timing"
};

export default function QuickBrief({person,brief,children,actions,showScore}:{
  person: BriefPerson; brief: ResearchBrief; children: ReactNode; actions?: ReactNode; showScore?: boolean;
}) {
  const signal=resolveSignal(brief,person.recentSignal);
  const signalUrl=safePublicUrl(signal?.url);
  const plan=callPlan(person,brief);
  const sources=new Map((brief.sources??[]).map(s=>[s.url,{title:s.title,date:s.date}]));
  if(signal && signalUrl && !sources.has(signalUrl))sources.set(signalUrl,{title:signal.headline,date:signal.date});
  const urls=[...sources.keys()];
  const citations=brief.claimCitations??{};
  function links(field:string) {
    return [...new Set(citations[field]?.flatMap(c=>c.sourceUrls).filter(url=>sources.has(url)))];
  }
  function refs(field:string) {
    const list=field==="recentSignal" && signalUrl?[signalUrl]:links(field);
    return list.map(url=><a key={url} className="qb-ref" href={url} target="_blank" rel="noreferrer" title={hostOf(url)||"Source"}>[{urls.indexOf(url)+1}]</a>);
  }
  const reason=signal && signalUrl && links("whyCallNow").includes(signalUrl) &&
    brief.whyCallNow && !brief.whyCallNow.includes(signal.headline) ? brief.whyCallNow : "";
  const fact=brief.accountFacts.findIndex((f,i)=>f && f.length<=190 && !f.startsWith("Source headline:") &&
    links("accountFacts."+i).length && !reason.includes(f) && f!==signal?.headline);
  const angle=brief.generationMode!=="evidence-only" && brief.pitchAngle.trim();
  const fit=links("scoreReasoning").length && brief.scoreReasoning!==angle ? brief.scoreReasoning : "";
  return <div className="qb">
    {brief.detailStatus==="building"&&<p role="status" className="qb-progress">Call brief ready. Checking fit and preparing details in the background. Confirm the match before outreach.</p>}
    {brief.detailStatus==="unavailable"&&<p role="status" className="qb-warning">Call brief saved. Extended research could not finish. Refresh research to try again.</p>}
    <div className="qb-label">Why call{showScore&&<span>Fit {brief.score}/100</span>}</div>
    {brief.generationMode==="evidence-only"&&<p>Preliminary evidence only. Refresh the brief for tailored call guidance.</p>}
    {(brief.olderResults||brief.usingBackup||!urls.length||brief.constraintCheck?.verified===false)&&
      <p className="qb-warning">{!urls.length?"No linked research sources. ":brief.olderResults?"Older research. ":brief.usingBackup?"Backup source. ":""}Check fit and timing before outreach.</p>}
    <div className="qb-row"><strong>Timing</strong><div>{signal&&signalUrl?<mark>{signal.headline} · {signal.date} {refs("recentSignal")}</mark>:"No recent signal confirmed. Check timing on the call."}</div></div>
    {reason&&<div className="qb-row"><strong>Why now</strong><div>{reason} {refs("whyCallNow")}</div></div>}
    {fit?<div className="qb-row"><strong>Fit</strong><div>{fit} {refs("scoreReasoning")}</div></div>:
      fact>=0&&<div className="qb-row"><strong>Company</strong><div>{brief.accountFacts[fact]} {refs("accountFacts."+fact)}</div></div>}
    {plan.offer&&<div className="qb-row"><strong>Your offer</strong><div>{plan.offer}</div></div>}
    <div className="qb-row"><strong>Angle to test</strong><div>{angle?<>{angle} {refs("pitchAngle")}</>:plan.offer?
      "Check who owns this decision, what they use today and whether they are open to a change.":
      "Confirm your product or service in the campaign and refresh this brief for a specific pitch."}</div></div>
    <div className="qb-opener">
      <div><strong>What to say</strong><CopyButton text={plan.opener+"\n\n"+plan.question} label="talk track"/></div>
      <div>{plan.opener} {refs("callOpeners."+plan.openerIndex)}</div>
      <div className="qb-ask"><strong>Then ask </strong>{plan.question} {refs("questionsToAsk."+plan.questionIndex)}</div>
    </div>
    <div className="qb-label">Likely objections and replies</div>
    {plan.replies.map(o=><div key={o.index} className="qb-reply">
      <strong>“{o.objection}”</strong> {refs("objections."+o.index+".objection")}
      <div>{o.response} {refs("objections."+o.index+".response")}</div>
    </div>)}
    {!plan.replies.length&&<p>No tailored replies saved. Refresh research with your offer in the campaign brief.</p>}
    {brief.detailStatus!=="building"&&actions}
    {!brief.detailStatus&&<details><summary>Full research</summary><div className="qb-full">{children}</div></details>}
    <details>
      <summary>Research sources ({urls.length})</summary>
      {!urls.length&&<p>No links saved. Refresh research to find sources.</p>}
      {urls.map((url,i)=>{
        const source=sources.get(url)!;
        const tags=new Set(Object.keys(citations).filter(k=>links(k).includes(url)).map(k=>topics[k.split(".")[0]]).filter(Boolean));
        if(url===signalUrl)tags.add("Timing");
        return <a key={url} className="qb-source" href={url} target="_blank" rel="noreferrer">
          <span>[{i+1}] {hostOf(url)} {source.date&&" · "+source.date}</span>
          <strong>{[...tags].join(" · ")||"Background"} ↗</strong>
        </a>;
      })}
    </details>
  </div>;
}
