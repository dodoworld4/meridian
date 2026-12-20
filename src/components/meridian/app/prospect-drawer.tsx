"use client";

import { EvidenceText } from "@/components/meridian/evidence-text";
import { useEffect, useMemo, useState } from "react";
import {
  Flame,
  TrendingUp,
  PhoneCall,
  MessageSquareQuote,
  Zap,
  Building2,
  ShieldQuestion,
  Mail,
  Linkedin,
  Clock,
  ListChecks,
  User as UserIcon,
  History,
  BrainCircuit,
  Download,
  RefreshCw,
  Bookmark,
} from "lucide-react";
import { Lock, User, UsersRound } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreRing, ScoreChip, TierBadge, StatusBadge, SourceChip, CopyButton, initialsOf, Spinner, PublicEmailChip, publicEmailSource } from "@/components/meridian/app/ui-bits";
import { ProspectTracking } from "@/components/meridian/app/prospect-tracking";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { api, parseBrief, type ProspectPatch, type ProspectDto, type ActivityEventDto, type LockStateDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { BriefEmailEditor } from "./brief-email-editor";

interface Props {
  prospect: ProspectDto | null;
  onClose: () => void;
  researching: boolean;
  trackingDisabled: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onWatch: (watched: boolean) => void;
  onResearch: () => void;
  onOutreachChanged: () => void;
  onPhoneImported?: (phone: string) => void;
}

export default function ProspectDrawer({ prospect, onClose, researching, trackingDisabled, onUpdate, onWatch, onResearch, onOutreachChanged, onPhoneImported }: Props) {
  const brief = useMemo(() => parseBrief(prospect?.briefJson || null), [prospect?.briefJson]);
  const [activity, setActivity] = useState<ActivityEventDto[] | null>(null);
  /* Call lock: acquiring on open tells teammates "being worked by X"; it is
     released when the drawer closes, when an activity is logged (server-side)
     or automatically after 30 minutes. */
  const [lock, setLock] = useState<LockStateDto | null>(null);
  const [lockNotice, setLockNotice] = useState("");

  // Load the pipeline timeline + acquire the call lock each time a prospect is opened
  useEffect(() => {
    let alive = true;
    if (!prospect) {
      const t = setTimeout(() => {
        if (!alive) return;
        setActivity(null);
        setLock(null);
        setLockNotice("");
      }, 0);
      return () => {
        alive = false;
        clearTimeout(t);
      };
    }
    api
      .getProspect(prospect.id)
      .then((r) => alive && setActivity(r.activity))
      .catch(() => alive && setActivity([]));
    api
      .lockProspect(prospect.id)
      .then((r) => {
        if (!alive) return;
        setLock(r.lock);
        setLockNotice("");
      })
      .catch((err) => {
        if (!alive) return;
        api
          .getLockState(prospect.id)
          .then((state) => alive && setLock(state))
          .catch(() => alive && setLock(null));
        setLockNotice(err instanceof Error ? err.message : "This lead is currently locked by a teammate.");
      });
    // Heartbeat: keep refreshing the 30-minute window while the drawer stays open.
    const heartbeat = prospect ? setInterval(() => {
      api.lockProspect(prospect.id).then((r) => alive && setLock(r.lock)).catch(() => undefined);
    }, 4 * 60 * 1000) : null;
    return () => {
      alive = false;
      if (heartbeat) clearInterval(heartbeat);
    };
  }, [prospect?.id]);

  function handleClose() {
    if (prospect && lock?.mine) {
      api.unlockProspect(prospect.id).catch(() => undefined);
    }
    setLock(null);
    setLockNotice("");
    onClose();
  }

  if (!prospect) return null;

  const heldByOther = lock?.locked && !lock.mine;

  const apolloMatch = prospect.source === "apollo" ? prospect.notes?.match(/^Apollo match: (.+)$/m)?.[1] : undefined;
  const urgencyMeta = {
    high: { label: "Call this week", cls: "border-goldline bg-goldsoft text-gold" },
    medium: { label: "Good window", cls: "border-line2 text-inkmuted" },
    low: { label: "Low urgency", cls: "border-line text-inkfaint" },
  }[brief?.urgency || "low"];

  return (
    <Sheet open={Boolean(prospect)} onOpenChange={(o) => !o && handleClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto border-line bg-bgbg p-0 sm:max-w-[640px] lg:max-w-[1000px] [&>button]:hidden">
        <div className="bg-noise" aria-hidden />
        <SheetHeader className="border-b border-line px-6 pb-5 pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-full border border-goldline bg-goldsoft font-semibold text-gold">
                {initialsOf(prospect.name)}
              </div>
              <div>
                <SheetTitle className="text-lg font-semibold tracking-tight">{prospect.name}</SheetTitle>
                <SheetDescription className="mt-0.5 text-sm text-inkmuted">
                  {[prospect.title, prospect.company].filter(Boolean).join(" · ") || "—"}
                </SheetDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close brief"
              className="rounded-md p-1.5 text-inkfaint transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
              </svg>
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ScoreChip score={prospect.score} />
            <TierBadge tier={prospect.tier} />
            <StatusBadge status={prospect.status} />
            <SourceChip source={prospect.source} />
            {prospect.ownerName ? (
              <Badge variant="outline" className="gap-1.5 border-line2 font-mono text-[10px] uppercase tracking-wider text-inkmuted">
                <User className="h-3 w-3" /> Owner: {prospect.ownerName}
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1.5 border-goldline font-mono text-[10px] uppercase tracking-wider text-gold">
                <UsersRound className="h-3 w-3" /> Unassigned
              </Badge>
            )}
            {brief && (
              <Badge variant="outline" className={cn("gap-1.5 font-mono text-[10px] uppercase tracking-wider", urgencyMeta.cls)}>
                <Flame className="h-3 w-3" /> {urgencyMeta.label}
              </Badge>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8 border-line2" onClick={() => onWatch(!prospect.watchedAt)}>
              <Bookmark className="h-3.5 w-3.5" /> {prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
            </Button>
          </div>
          {(heldByOther || lockNotice) && (
            <div
              role="status"
              className={cn(
                "mt-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed",
                heldByOther ? "border-goldline bg-goldsoft text-inkmuted" : "border-destructive/40 bg-destructive/10 text-destructive"
              )}
            >
              <Lock className="mt-0.5 h-3.5 w-3.5 flex-none" />
              <span>
                {heldByOther
                  ? `Being worked by ${lock?.lockedByName || "a teammate"} — the lead is locked for about 30 minutes or until they log the call.`
                  : lockNotice}
              </span>
            </div>
          )}
          <div className="mt-3">
            <ProspectTracking key={prospect.id} prospect={prospect} disabled={trackingDisabled} onUpdate={onUpdate} onPhoneImported={onPhoneImported} />
          </div>
        </SheetHeader>

        <div className="relative px-6 py-6">
          {apolloMatch && (
            <section className="glass mb-5 rounded-xl p-4">
              <h3 className="text-sm font-semibold">Why Apollo matched this prospect</h3>
              <p className="mt-1 text-sm text-inkmuted">{apolloMatch}</p>
            </section>
          )}
          {(researching || prospect.status === "researching") && <div className="mb-4"><ResearchProgress name={prospect.name} /></div>}
          {!brief ? (
            !researching && prospect.status !== "researching" && <div className="space-y-3 py-8 text-center">
              <p className="text-sm text-inkmuted">This lead has no research brief yet. Run research to check fit, gather sources and prepare an email.</p>
              <Button onClick={onResearch} disabled={trackingDisabled}>Research this lead · 1 brief</Button>
            </div>
          ) : (
            <div className="space-y-7">
              <section className="rounded-xl border border-goldline bg-goldsoft p-4">
                <h2 className="text-sm font-semibold">Use this brief before reaching out</h2>
                <p className="mt-2 text-sm leading-relaxed text-inkmuted">Read the fit reasoning, open the research sources and check uncertain details. Edit your campaign draft beside the evidence and remove unsupported claims before using it.</p>
                <a href="#brief-email" className="mt-3 inline-block text-sm font-medium text-gold underline" onClick={(event) => { event.preventDefault(); document.getElementById("brief-email")?.scrollIntoView({ block: "start" }); }}>Jump to email draft</a>
              </section>
              {/* Score */}
              <section className="glass rounded-xl p-4">
                <div className="flex items-center gap-4">
                  <ScoreRing score={brief.score} size={58} />
                  <div className="min-w-0">
                    <p className="mono-label text-[9px]">PRIORITY SCORE</p>
                    <p className="mt-1 text-sm leading-relaxed text-inkmuted">{brief.scoreReasoning}</p>
                  </div>
                </div>
              </section>

              {/* Why call now */}
              <section>
                <SectionTitle icon={<TrendingUp className="h-3.5 w-3.5" />} label="WHY CALL THEM NOW" />
                <div className="mt-2.5 rounded-xl border border-goldline bg-goldsoft p-4">
                  <p className="text-sm leading-relaxed text-ink">{brief.whyCallNow}</p>
                </div>
              </section>

              {/* Call openers */}
              <section>
                <SectionTitle icon={<PhoneCall className="h-3.5 w-3.5" />} label="CALL OPENERS" />
                <div className="mt-2.5 space-y-2.5">
                  {brief.callOpeners.map((opener, i) => (
                    <div key={i} className="group relative rounded-xl border border-line p-3.5 pr-16">
                      <Badge variant="outline" className="mb-2 border-line font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                        {opener.type || "opener"}
                      </Badge>
                      <p className="text-sm leading-relaxed text-inkmuted">&ldquo;{opener.text}&rdquo;</p>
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
                <p className="mt-2.5 text-sm leading-relaxed text-inkmuted">{brief.pitchAngle}</p>
              </section>

              {/* Icebreakers */}
              <section>
                <SectionTitle icon={<Zap className="h-3.5 w-3.5" />} label="ICEBREAKERS" />
                <div className="mt-2.5 grid gap-2">
                  {brief.icebreakers.map((ice, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 rounded-lg border border-line px-3.5 py-2.5">
                      <p className="text-sm text-inkmuted">{ice}</p>
                      <CopyButton text={ice} label="icebreaker" />
                    </div>
                  ))}
                </div>
              </section>

              {/* Trigger events */}
              {brief.triggerEvents?.length > 0 && (
                <section>
                  <SectionTitle icon={<Flame className="h-3.5 w-3.5" />} label="TRIGGER EVENTS" />
                  <ul className="mt-2.5 space-y-1.5">
                    {brief.triggerEvents.map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-inkmuted">
                        <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-gold" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Evidence — URLs come directly from the search results used for this brief. */}
              <div className="grid items-start gap-5 lg:grid-cols-2">
                <section className="min-w-0">
                  <SectionTitle icon={<History className="h-3.5 w-3.5" />} label="RESEARCH SOURCES" />
                  {prospect.evidence && <div className="mt-2"><EvidenceText>{prospect.evidence}</EvidenceText></div>}
                  {!brief.sources?.length && <p className="mt-2 text-sm text-inkmuted">No source links are attached. Verify claims before using them in outreach.</p>}
                  <div className="mt-2.5 space-y-2">
                    {brief.sources?.map((source, i) => (
                      <div
                        key={source.url || i}
                        className="block rounded-lg border border-line px-3.5 py-3 transition-colors hover:border-goldline hover:bg-goldsoft/30"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <a href={source.url.startsWith("https://") ? source.url : undefined} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gold underline">{source.title || source.host || "Research source"}</a>
                          <span className="font-mono text-[9px] uppercase tracking-wider text-inkfaint">{source.date || source.host}</span>
                        </div>
                        {source.snippet && <EvidenceText>{source.snippet}</EvidenceText>}
                        <p className="mt-1 truncate text-[10px] text-gold">{source.url}</p>
                      </div>
                    ))}
                  </div>
                </section>
                <section id="brief-email" className="min-w-0 scroll-mt-6 rounded-xl border border-line p-4">
                  <SectionTitle icon={<Mail className="h-3.5 w-3.5" />} label="EMAIL DRAFT" />
                  <div className="mt-3">
                    <BriefEmailEditor key={prospect.id} campaignId={prospect.campaignId} prospectId={prospect.id} suggestion={brief.emailDraft} canGenerate={["researched", "contacted", "qualified"].includes(prospect.status)} onChanged={onOutreachChanged} />
                  </div>
                </section>
              </div>

              {/* Account facts */}
              {brief.accountFacts?.length > 0 && (
                <section>
                  <SectionTitle icon={<Building2 className="h-3.5 w-3.5" />} label="ACCOUNT FACTS" />
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {brief.accountFacts.map((f, i) => (
                      <div key={i} className="rounded-lg border border-line bg-ink/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-inkmuted">
                        {f}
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
                  <p className="mt-2 text-sm text-inkmuted">{brief.bestTimeToCall}</p>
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
              </section>

              {/* Contact meta */}
              <section className="rounded-xl border border-line bg-ink/[0.03] p-4">
                <p className="mono-label text-[9px]">CONTACT DETAILS</p>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                  {prospect.email && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <MetaItem icon={<Mail className="h-3 w-3" />} label="Email" value={prospect.email} />
                      <PublicEmailChip sourceHost={publicEmailSource(prospect.notes)} />
                    </div>
                  )}
                  {prospect.phone && <MetaItem icon={<PhoneCall className="h-3 w-3" />} label="Phone" value={prospect.phone} />}
                  {prospect.location && <MetaItem icon={<UserIcon className="h-3 w-3" />} label="Location" value={prospect.location} />}
                  {prospect.industry && <MetaItem icon={<Building2 className="h-3 w-3" />} label="Industry" value={prospect.industry} />}
                  {prospect.companySize && <MetaItem icon={<Building2 className="h-3 w-3" />} label="Size" value={`${prospect.companySize} employees`} />}
                  {prospect.website && <MetaItem icon={<Building2 className="h-3 w-3" />} label="Website" value={prospect.website} />}
                </dl>
                {prospect.linkedinUrl && (
                  <a
                    href={prospect.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Linkedin className="h-3 w-3" /> View LinkedIn profile
                  </a>
                )}
              </section>

              {/* Activity timeline */}
              <section>
                <SectionTitle icon={<History className="h-3.5 w-3.5" />} label="ACTIVITY TIMELINE" />
                <div className="mt-2.5 rounded-xl border border-line bg-ink/[0.03] p-4">
                  {activity === null ? (
                    <div className="flex justify-center py-5">
                      <Spinner className="text-gold" />
                    </div>
                  ) : activity.length === 0 ? (
                    <p className="py-2 text-xs text-inkfaint">No activity recorded for this lead yet.</p>
                  ) : (
                    <ol className="relative space-y-3 border-l border-line pl-4">
                      {activity.map((event) => (
                        <li key={event.id} className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border border-line2 bg-bgbg">
                            <span className={cn("absolute inset-[3px] rounded-full", event.type === "researched" ? "bg-gold" : "bg-ink/25")} />
                          </span>
                          <p className="text-xs leading-relaxed text-inkmuted">{event.message || event.type}</p>
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                            <TimelineIcon type={event.type} /> {new Date(event.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SectionTitle({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <p className="mono-label flex items-center gap-2 text-[9.5px]">
      <span className="text-gold">{icon}</span> {label}
    </p>
  );
}

function TimelineIcon({ type }: { type: string }) {
  const map: Record<string, React.ReactNode> = {
    created: <Download className="h-2.5 w-2.5" />,
    researched: <BrainCircuit className="h-2.5 w-2.5" />,
    status: <RefreshCw className="h-2.5 w-2.5" />,
    queued: <Clock className="h-2.5 w-2.5" />,
  };
  return map[type] || <History className="h-2.5 w-2.5" />;
}

function MetaItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-inkfaint">{icon}</span>
      <dt className="text-inkfaint">{label}:</dt>
      <dd className="truncate text-inkmuted">{value}</dd>
    </div>
  );
}
