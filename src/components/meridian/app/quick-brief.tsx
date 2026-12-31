"use client";

import { useState, type ReactNode } from "react";
import { CopyButton } from "./ui-bits";
import { safePublicUrl, hostOf } from "@/lib/prospect-view";
import { resolveSignal } from "@/lib/brief-script";
import { callPlan } from "@/lib/call-plan";
import type { ResearchBrief } from "@/lib/types";
import type { ProspectDto } from "@/lib/client-api";

export type BriefPerson = Pick<ProspectDto,"id"|"name"|"title"|"company"|"callContext"|"sellerOffer"|"phone"|"score"|"email"|"briefJson"|"recentSignal"|"targetAccountEvidence"|"evidence">;

const topics: Record<string,string> = {
  whyCallNow:"Reason to call", recentSignal:"Timing", scoreReasoning:"Fit", accountFacts:"Company",
  callOpeners:"Opener", pitchAngle:"Offer fit", objections:"Objections", questionsToAsk:"Questions",
  triggerEvents:"Timing", intentHook:"Timing"
};

const responses = [
  ["friction","There’s a problem"],
  ["covered","Already handled"],
  ["referral","Someone else owns it"],
] as const;
type ResponseKey = typeof responses[number][0];

export default function QuickBrief({person,brief,children,actions,showScore}:{
  person: BriefPerson; brief: ResearchBrief; children: ReactNode; actions?: ReactNode; showScore?: boolean;
}) {
  const [alternative,setAlternative]=useState(0);
  const [answer,setAnswer]=useState<{id:string;key:ResponseKey} | null>(null);
  const selected=answer?.id===person.id ? answer.key : null;
  const contact=person.targetAccountEvidence?.phone;
  const phoneSource=contact?.value===person.phone && contact?.verification==="verified" && safePublicUrl(contact.url);
  const signal=resolveSignal(brief,person.recentSignal,person);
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
  const angle=brief.generationMode!=="evidence-only" && brief.pitchAngle.length<=260 && brief.pitchAngle.trim();
  const fit=links("scoreReasoning").length && brief.scoreReasoning!==angle ? brief.scoreReasoning : "";
  const openers=plan.openers;
  const active=openers[alternative]??openers[0];
  const opener=active?.text??plan.opener;
  const followUp=selected && plan.followUps[selected];
  const propose=!selected || selected==="friction";
  const lines=[opener,plan.question,...(followUp?[followUp]:[]),...(propose?[plan.meetingAsk]:[])];
  const fields=["callOpeners."+(active?.index??plan.openerIndex),"questionsToAsk."+plan.questionIndex,
    ...(followUp?["followUps."+selected]:[]),"meetingAsk"];
  const labels=["Open the call","Ask and listen",...(followUp?["Follow their answer"]:[]),"If interested, propose a meeting"];
  return <div className="qb">
    <div className="qb-label">Call playbook{showScore&&<span>Fit {brief.score}/100</span>}</div>
    {!showScore && person.phone && <div className="mb-2 flex flex-wrap items-center gap-2">
      <strong>{person.phone}</strong>
      {phoneSource?<a className="text-xs underline" href={phoneSource} target="_blank" rel="noreferrer">Verified phone</a>:<span className="play-muted text-xs">Unverified phone</span>}
    </div>}
    {brief.detailStatus==="building"&&<p role="status" className="qb-progress">Call brief ready. Checking fit and preparing details in the background. Confirm the match before outreach.</p>}
    {brief.detailStatus==="unavailable"&&<p role="status" className="qb-warning">Call brief saved. Extended research could not finish. Refresh research to try again.</p>}

    {brief.generationMode==="evidence-only"&&<p>Preliminary evidence only. Refresh the brief for tailored call guidance.</p>}
    {(brief.olderResults||brief.usingBackup||!urls.length||brief.constraintCheck?.verified===false)&&
      <p className="qb-warning">{!urls.length?"No linked research sources. ":brief.olderResults?"Older research. ":brief.usingBackup?"Backup source. ":""}Check fit and timing before outreach.</p>}
    <div className="play-why">
      <strong>Why call</strong>
      {signal && signalUrl ? <div><mark>{signal.headline} · {signal.date} {refs("recentSignal")}</mark></div> :
        <div className="play-muted">No recent signal confirmed. Check timing on the call.</div>}
      {reason ? <div>{reason} {refs("whyCallNow")}</div> : fit ? <div>{fit} {refs("scoreReasoning")}</div> :
        fact>=0 && <div>{brief.accountFacts[fact]} {refs("accountFacts."+fact)}</div>}
      {angle?<div>{angle} {refs("pitchAngle")}</div>:plan.offer?<div>{plan.offer}</div>:
        <div>Add your offer in Seller knowledge and refresh research for a tailored opener.</div>}
    </div>
    <div className="play-grid">
      <div className="play-script">
        <div className="play-head"><strong>What to say</strong><CopyButton text={lines.join("\n\n")} label="talk track"/></div>
        {lines.map((line,i)=>
          <div key={labels[i]} className="play-line">
            <span aria-hidden="true">{i+1}</span>
            <div>
              <div className="play-step">{labels[i]}
                {!i&&openers.length>1&&<button type="button" onClick={()=>setAlternative((alternative+1)%openers.length)}>Try another opener</button>}
              </div>
              {line} {refs(fields[i])}
              {i===1&&<div className="play-answers" role="group" aria-label="How did they respond?">
                <span>How did they respond?</span>
                {responses.map(([key,label])=><button type="button" key={key} aria-pressed={selected===key}
                  onClick={()=>setAnswer(selected===key?null:{id:person.id,key})}>{label}</button>)}
                {selected&&<button type="button" onClick={()=>setAnswer(null)}>Reset</button>}
              </div>}
            </div>
          </div>)}
      </div>
      <div className="play-support">
        <div className="play-head"><strong>Handle objections</strong></div>
        {plan.replies.map(o=><details key={o.index} className="play-reply">
          <summary>{o.objection}</summary>
          <div><strong>{o.index<0?"Approved reply":"Suggested reply"}</strong>
          {o.response} {refs("objections."+o.index+".response")}</div>
        </details>)}
        {!plan.replies.length&&<p>No replies saved. Refresh research with your offer in Seller knowledge.</p>}
        {plan.offer&&<details className="play-reply"><summary>Your offer</summary><div>{plan.offer}</div></details>}
      </div>
    </div>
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
