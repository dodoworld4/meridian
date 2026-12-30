"use client";
import QuickBrief, {type BriefPerson} from "./quick-brief";
import type { ReactNode } from "react";
import { Flame, TrendingUp, PhoneCall, MessageSquareQuote, Zap, Building2, ShieldQuestion, Mail, Linkedin, Clock, ListChecks, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Accordion,AccordionContent,AccordionItem,AccordionTrigger } from "@/components/ui/accordion";
import { EvidenceText } from "@/components/meridian/evidence-text";
import { ScoreRing, CopyButton, ConstraintCheckNote } from "./ui-bits";
import { SourceLedger,SourceLedgerCounts } from "./source-ledger";
import { ProspectSignal,ProspectTargetEvidence } from "./prospect-intelligence";
import { buildBriefLedger,safePublicUrl } from "@/lib/prospect-view";
import { parseBrief } from "@/lib/client-api";
import type { ResearchBrief } from "@/lib/types";

const str=(v:unknown)=>typeof v==="string"?v:"";
const arr=<T,>(v:T[]|undefined|null):T[]=>Array.isArray(v)?v:[];
// Stored briefs can predate newer optional fields or contain preliminary evidence.
export function readClassicBrief(prospect: BriefPerson): ResearchBrief | null {
  const raw=parseBrief(prospect.briefJson);
  if(!raw || typeof raw!=="object" || Array.isArray(raw))return null;
  const claimCitations=Object.fromEntries(Object.entries(raw.claimCitations ?? {}).map(([field,entries])=>[field,arr(entries).filter(c=>c && typeof c.claim==="string").map(c=>({...c,sourceUrls:arr(c.sourceUrls).map(safePublicUrl).filter((u):u is string=>!!u)}))]));
  return {...raw,
    score:Number.isFinite(raw.score)?raw.score:prospect.score,
    scoreReasoning:str(raw.scoreReasoning),whyCallNow:str(raw.whyCallNow),pitchAngle:str(raw.pitchAngle),
    callOpeners:arr(raw.callOpeners).map(v=>({...v,type:str(v?.type),text:str(v?.text)})) as ResearchBrief["callOpeners"],
    icebreakers:arr(raw.icebreakers).map(str),triggerEvents:arr(raw.triggerEvents).map(str),
    accountFacts:arr(raw.accountFacts).map(str),objections:arr(raw.objections).map(v=>({objection:str(v?.objection),response:str(v?.response)})),
    emailDraft:{subject:str(raw.emailDraft?.subject),body:str(raw.emailDraft?.body)},linkedinDraft:str(raw.linkedinDraft),
    bestTimeToCall:str(raw.bestTimeToCall),nextSteps:arr(raw.nextSteps).map(str),questionsToAsk:arr(raw.questionsToAsk).map(str),
    sources:arr(raw.sources).flatMap(s=>{const url=safePublicUrl(s?.url);return url?[{...s,url}]:[]}),claimCitations
  };
}

export default function ClassicResearchBrief({prospect,brief,emailEditor,actions,showScore}:{prospect:BriefPerson;actions?:ReactNode;showScore?:boolean;brief:ResearchBrief;emailEditor?:ReactNode}){
  const ledger=buildBriefLedger(brief,brief.sources??[],{hasEmail:Boolean(prospect.email)});
  const cite=(field:string)=>brief.claimCitations?.[field]?.flatMap(({claim,sourceUrls},i)=>sourceUrls.map((url,j)=><a key={i+"-"+j} href={url} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-gold underline" title={claim}>Source {j+1}</a>));
  return <QuickBrief key={prospect.id} showScore={showScore} person={prospect} brief={brief} actions={<>{actions}
    {(emailEditor||brief.emailDraft.subject||brief.emailDraft.body)&&<details><summary>Email draft</summary>
              <section>
                <SectionTitle icon={<Mail className="h-3.5 w-3.5" />} label="COLD EMAIL DRAFT" />{emailEditor ? <div className="mt-2.5 rounded-xl border border-line p-3.5">{emailEditor}</div> :
                <div className="mt-2.5 rounded-xl border border-line">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <p className="text-sm font-medium text-ink">{brief.emailDraft.subject}</p>
                    <CopyButton text={`Subject: ${brief.emailDraft.subject}\n\n${brief.emailDraft.body}`} label="email" />
                  </div>
                  <p className="whitespace-pre-wrap px-4 py-3.5 text-sm leading-relaxed text-inkmuted">{brief.emailDraft.body}</p>
                </div>}
              </section>

    </details>}</>} sources={<>
              {/* Evidence — URLs come directly from the search results used for this brief. */}
              {(
                <section>
                  <SectionTitle icon={<History className="h-3.5 w-3.5" />} label="RESEARCH SOURCES" />{prospect.evidence && <div className="mt-2"><EvidenceText>{prospect.evidence}</EvidenceText></div>}{!brief.sources?.length && <p className="mt-2 text-sm text-inkmuted">No source links are attached. Verify claims before using them in outreach.</p>}<details className="mt-2 rounded-lg border border-line bg-panel p-3"><summary className="cursor-pointer text-xs font-semibold">Claim evidence and confidence</summary><div className="mt-2"><SourceLedgerCounts ledger={ledger}/><SourceLedger items={ledger.whyNow} label="Why them, why now" empty="No evidence captured yet."/></div></details>
                  <div className="mt-2.5 space-y-2">
                    {(brief.sources ?? []).map((source, i) => (
                      <a
                        key={source.url || i}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg border border-line px-3.5 py-3 transition-colors hover:border-goldline hover:bg-goldsoft/30"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-ink">{source.title || source.host || "Research source"}</span>
                          <span className="font-mono text-[9px] uppercase tracking-wider text-inkfaint">{source.date || source.host}</span>
                        </div>
                        {source.snippet && <p className="mt-1 text-xs leading-relaxed text-inkmuted">{source.snippet}</p>}
                        <p className="mt-1 break-all text-[10px] text-gold">{source.url}</p>
                      </a>
                    ))}
                  </div>
                </section>
              )}

</>}>
    <div className="space-y-7 min-w-0 break-words">
{/* Score */}
              <section className="glass rounded-xl p-4">
                <div className="flex items-center gap-4">
                  <ScoreRing score={brief.score} size={58} />
                  <div className="min-w-0">
                    <p className="mono-label text-[9px]">PRIORITY SCORE</p>
                    <p className="mt-1 text-sm leading-relaxed text-inkmuted">{brief.scoreReasoning}{cite("scoreReasoning")}</p>
                  </div>
                </div>
              </section>

              {brief.olderResults && <p className="text-xs text-inkmuted">Using older results.</p>}{brief.usingBackup && <p className="text-xs text-inkmuted">Using a backup source.</p>}{/* Why call now */}
              <section>
                <SectionTitle icon={<TrendingUp className="h-3.5 w-3.5" />} label="WHY CALL THEM NOW" />
                <div className="mt-2.5 rounded-xl border border-goldline bg-goldsoft p-4">
                  <p className="text-sm leading-relaxed text-ink">{brief.whyCallNow || "No reason to call has been verified yet."}{cite("whyCallNow")}</p>{ledger.gaps.length > 0 && <div className="mt-3 border-t border-goldline pt-3"><p className="text-xs font-semibold">Gaps to verify before you mention them</p><SourceLedger items={ledger.gaps} label="Gaps to verify"/></div>}
                </div>
              </section>

              {/* Call openers */}
              <section>
                <SectionTitle icon={<PhoneCall className="h-3.5 w-3.5" />} label="CALL OPENERS" />
                <div className="mt-2.5 space-y-2.5">
                  {!brief.callOpeners.length && <p className="text-sm text-inkmuted">No opener saved yet.</p>}{brief.callOpeners.map((opener, i) => (
                    <div key={i} className="group relative rounded-xl border border-line p-3.5 pr-16">
                      <Badge variant="outline" className="mb-2 border-line font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                        {opener.type || "opener"}
                      </Badge>
                      <p className="text-sm leading-relaxed text-inkmuted">&ldquo;{opener.text}&rdquo;{cite("callOpeners."+i)}</p>
                      <div className="absolute right-3 top-3 opacity-60 transition-opacity group-hover:opacity-100">
                        <CopyButton text={opener.text} label="opener" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Pitch angle */}
              <section>
                <SectionTitle icon={<MessageSquareQuote className="h-3.5 w-3.5" />} label="REASON TO PITCH / ANGLE" />
                <p className="mt-2.5 text-sm leading-relaxed text-inkmuted">{brief.pitchAngle}{cite("pitchAngle")}</p>{!!brief.questionsToAsk?.length && <div className="mt-3 rounded-lg border border-line p-3"><p className="text-xs font-semibold text-ink">Questions to ask</p><ul className="mt-2 space-y-2 text-sm text-inkmuted">{brief.questionsToAsk.map((q,i)=><li key={i}>{q}{cite("questionsToAsk."+i)}</li>)}</ul></div>}
              </section>

              {/* Icebreakers */}
              <section>
                <SectionTitle icon={<Zap className="h-3.5 w-3.5" />} label="ICEBREAKERS" />
                <div className="mt-2.5 grid gap-2">
                  {brief.icebreakers.map((ice, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 rounded-lg border border-line px-3.5 py-2.5">
                      <p className="text-sm text-inkmuted">{ice}{cite("icebreakers."+i)}</p>
                      <CopyButton text={ice} label="icebreaker" />
                    </div>
                  ))}
                </div>
              </section>

              {/* Trigger events */}
              {(brief.triggerEvents.length > 0 || !!prospect.recentSignal || !!brief.recentSignal) && (
                <section>
                  <SectionTitle icon={<Flame className="h-3.5 w-3.5" />} label="TRIGGER EVENTS" />
                  <ProspectSignal prospect={{recentSignal:prospect.recentSignal ?? brief.recentSignal}} /><ul className="mt-2.5 space-y-1.5">
                    {brief.triggerEvents.map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-inkmuted">
                        <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-gold" />
                        {t}{cite("triggerEvents."+i)}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Account facts */}
              {(brief.accountFacts.length > 0 || !!brief.constraintCheck || !!prospect.targetAccountEvidence) && (
                <section>
                  <SectionTitle icon={<Building2 className="h-3.5 w-3.5" />} label="ACCOUNT FACTS" />{brief.constraintCheck && <div className="mt-2"><ConstraintCheckNote check={brief.constraintCheck}/></div>}<ProspectTargetEvidence prospect={prospect}/>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {brief.accountFacts.map((f, i) => (
                      <div key={i} className="rounded-lg border border-line bg-ink/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-inkmuted">
                        {f}{cite("accountFacts."+i)}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Objections */}
              {brief.objections?.length > 0 && (
                <section>
                  <SectionTitle icon={<ShieldQuestion className="h-3.5 w-3.5" />} label="OBJECTION HANDLING" />
                  <Accordion type="single" collapsible className="mt-2.5">
                    {brief.objections.map((o, i) => (
                      <AccordionItem key={i} value={`obj-${i}`} className="border-line">
                        <AccordionTrigger className="py-3 text-left text-sm text-ink hover:no-underline">
                          <span className="text-inkmuted">&ldquo;{o.objection}&rdquo;</span>
                        </AccordionTrigger>
                        <AccordionContent className="text-sm leading-relaxed text-inkmuted">{o.response}</AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              )}

              {/* LinkedIn draft */}
              <section>
                <SectionTitle icon={<Linkedin className="h-3.5 w-3.5" />} label="LINKEDIN MESSAGE" />
                <div className="mt-2.5 flex items-start justify-between gap-3 rounded-xl border border-line p-4">
                  <p className="text-sm leading-relaxed text-inkmuted">{brief.linkedinDraft}</p>
                  <CopyButton text={brief.linkedinDraft} label="LinkedIn message" />
                </div>
              </section>

              {/* Best time + next steps */}
              <section className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line p-4">
                  <p className="mono-label flex items-center gap-2 text-[9px]">
                    <Clock className="h-3 w-3 text-gold" /> BEST TIME TO CALL
                  </p>
                  <p className="mt-2 text-sm text-inkmuted">{brief.bestTimeToCall}{cite("bestTimeToCall")}</p>
                </div>
                <div className="rounded-xl border border-line p-4">
                  <p className="mono-label flex items-center gap-2 text-[9px]">
                    <ListChecks className="h-3 w-3 text-gold" /> NEXT STEPS
                  </p>
                  <ul className="mt-2 space-y-1">
                    {brief.nextSteps.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-inkmuted">
                        <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-goldline" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>    <p className="text-[11px] leading-relaxed text-inkfaint">Scores are an assessment. Check source dates and confirm the claims before outreach.</p>
  </div></QuickBrief>;
}
function SectionTitle({ icon, label }: { icon: ReactNode; label: string }) {
  return <p className="mono-label flex items-center gap-2 text-[9.5px]"><span className="text-gold">{icon}</span> {label}</p>;
}
