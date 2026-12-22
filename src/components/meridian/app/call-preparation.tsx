"use client";

import { Clock, MessageCircle, PhoneCall, Target, ListChecks } from "lucide-react";
import { CopyButton } from "./ui-bits";
import type { ResearchBrief } from "@/lib/types";

export function CallPreparation({ brief, name, citations }: {
  brief: ResearchBrief;
  name: string;
  citations: (field: string) => React.ReactNode;
}) {
  const opener = brief.callOpeners?.find(item => item.type === "signal-based") || brief.callOpeners?.[0];
  const openerIndex = opener ? brief.callOpeners.indexOf(opener) : -1;
  const firstName = name.trim().split(/\s+/)[0];
  return <div className="space-y-4">
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2 text-gold"><Target className="size-4" /><h2 className="text-base font-semibold text-ink">Why call {firstName}?</h2></div>
      <p className="mt-3 text-sm leading-6 text-ink">{brief.whyCallNow || "No recent reason to call has been verified."}{citations("whyCallNow")}</p>
      {brief.pitchAngle && <div className="mt-3 border-t border-line pt-3">
        <p className="text-xs font-semibold text-inkmuted">How your offer fits</p>
        <p className="mt-1 text-sm leading-6 text-inkmuted">{brief.pitchAngle}{citations("pitchAngle")}</p>
      </div>}
      {brief.recentSignal && /^https?:\/\//i.test(brief.recentSignal.url) && <div className="mt-3 rounded-lg bg-ink/5 p-3 text-sm">
        <p className="text-xs font-semibold text-inkmuted">Latest signal · <time dateTime={brief.recentSignal.date}>{brief.recentSignal.date}</time></p>
        <a className="mt-1 block text-gold underline" href={brief.recentSignal.url} target="_blank" rel="noopener noreferrer">{brief.recentSignal.headline}</a>
      </div>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-inkmuted">
        <span className="rounded-full border border-line px-2.5 py-1">Priority {brief.score}/100</span>
        <span>{brief.scoreReasoning}{citations("scoreReasoning")}</span>
      </div>
    </section>
    {opener && <section className="rounded-2xl border border-goldline bg-goldsoft p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-gold"><PhoneCall className="size-4" /><h2 className="text-base font-semibold text-ink">Start the call</h2></div>
        <CopyButton text={opener.text} label="call opener" />
      </div>
      <p className="mt-3 text-base leading-7 text-ink">“{opener.text}”{citations(`callOpeners.${openerIndex}`)}</p>
    </section>}
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2"><Clock className="size-4 text-gold" /><h2 className="font-semibold">When to call</h2></div>
      <p className="mt-2 text-sm leading-6 text-inkmuted">{brief.bestTimeToCall || "Choose a business hour in the prospect’s local time zone."}{citations("bestTimeToCall")}</p>
      <p className="mt-2 text-xs text-inkfaint">Suggested timing. Confirm the prospect’s time zone and availability.</p>
    </section>
    {!!brief.questionsToAsk?.length && <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center gap-2"><ListChecks className="size-4 text-gold" /><h2 className="font-semibold">Questions to ask</h2></div>
      <ol className="mt-3 space-y-3">{brief.questionsToAsk.slice(0, 3).map((q, i) => <li key={i} className="flex gap-3 text-sm leading-6 text-inkmuted">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-xs">{i + 1}</span>
        <span>{q}{citations(`questionsToAsk.${i}`)}</span>
      </li>)}</ol>
    </section>}
    {(brief.triggerEvents?.length > 0 || brief.icebreakers?.length > 0 || brief.callOpeners?.length > 1) && <details className="rounded-2xl border border-line bg-panel p-5">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold"><MessageCircle className="size-4 text-gold" />More conversation ideas</summary>
      <div className="mt-3 space-y-3 text-sm text-inkmuted">
        {brief.triggerEvents?.map((event, i) => <p key={"event"+i}>{event}{citations(`triggerEvents.${i}`)}</p>)}
        {brief.callOpeners?.map((item, i) => i !== openerIndex && <div key={i} className="flex items-start gap-3"><p className="flex-1">“{item.text}”{citations(`callOpeners.${i}`)}</p><CopyButton text={item.text} label="alternative opener" /></div>)}
        {brief.icebreakers?.map((item, i) => <p key={"ice"+i}>{item}{citations(`icebreakers.${i}`)}</p>)}
      </div>
    </details>}
  </div>;
}
