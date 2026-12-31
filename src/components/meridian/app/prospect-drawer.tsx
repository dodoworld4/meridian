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
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScoreRing, ScoreChip, TierBadge, StatusBadge, SourceChip, CopyButton, initialsOf, Spinner, PublicEmailChip, publicEmailSource, ConstraintCheckNote } from "@/components/meridian/app/ui-bits";
import { ProspectTracking } from "@/components/meridian/app/prospect-tracking";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { api, parseBrief, type ProspectPatch, type ProspectDto, type ActivityEventDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";
import { BriefEmailEditor } from "./brief-email-editor";
import ClassicResearchBrief, {readClassicBrief} from "./classic-research-brief";
import { ProspectOutcome } from "./prospect-intelligence";
import { CallWorkspace } from "./call-workspace";

interface Props {
  sellerOffer?: string;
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

export default function ProspectDrawer({ sellerOffer, prospect, onClose, researching, trackingDisabled, onUpdate, onWatch, onResearch, onOutreachChanged, onPhoneImported }: Props) {
  const brief = useMemo(() => prospect ? readClassicBrief(prospect.callPreview ? {...prospect,briefJson:prospect.callPreview} : prospect) : null, [prospect?.briefJson, prospect?.callPreview]);
  const [activity, setActivity] = useState<ActivityEventDto[] | null>(null);

  // Load the pipeline timeline each time a prospect is opened
  useEffect(() => {
    let alive = true;
    if (!prospect) {
      const t = setTimeout(() => alive && setActivity(null), 0);
      return () => {
        alive = false;
        clearTimeout(t);
      };
    }
    api
      .getProspect(prospect.id)
      .then((r) => alive && setActivity(r.activity))
      .catch(() => alive && setActivity([]));
    return () => {
      alive = false;
    };
  }, [prospect?.id]);

  if (!prospect) return null;

  const apolloMatch = prospect.source === "apollo" ? prospect.notes?.match(/^Apollo match: (.+)$/m)?.[1] : undefined;
  const urgencyMeta = {
    high: { label: "High priority", cls: "border-goldline bg-goldsoft text-gold" },
    medium: { label: "Medium priority", cls: "border-line2 text-inkmuted" },
    low: { label: "Low priority", cls: "border-line text-inkfaint" },
  }[brief?.urgency || "low"];

  return (
    <Sheet open={Boolean(prospect)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden border-line bg-bgbg p-0 sm:max-w-[640px] [&>button]:hidden">
        <div className="bg-noise" aria-hidden />
        <SheetHeader className="flex-none border-b border-line bg-panel px-6 py-5">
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
              onClick={onClose}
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
            {brief && (
              <Badge variant="outline" className={cn("gap-1.5 font-mono text-[10px] uppercase tracking-wider", urgencyMeta.cls)}>
                <Flame className="h-3 w-3" /> {urgencyMeta.label}
              </Badge>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" className="h-8" onClick={() => onWatch(!prospect.watchedAt)}>
              <Bookmark className="h-3.5 w-3.5" /> {prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
            </Button>
            {brief && (
              <Button size="sm" variant="outline" className="h-8" disabled={trackingDisabled || researching} onClick={onResearch}>
                <RefreshCw className={cn("h-3.5 w-3.5", researching && "animate-spin")} /> {researching ? "Researching…" : "Refresh research"}
              </Button>
            )}
          </div>
          <ProspectOutcome key={prospect.id} prospect={prospect} onUpdate={onUpdate} disabled={trackingDisabled || researching} compact />
        </SheetHeader>

        <div className="desk-scroll min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="space-y-7">
            <div className="min-w-0 space-y-7">
          {apolloMatch && (
            <section className="rounded-xl border border-line bg-panel p-4">
              <h3 className="text-sm font-semibold">Why Apollo matched this prospect</h3>
              <p className="mt-1 text-sm text-inkmuted">{apolloMatch}</p>
            </section>
          )}
          {!prospect.callPreview && (researching || prospect.status === "researching") && <ResearchProgress name={prospect.name} />}
          {!brief && <CallWorkspace key={prospect.id} prospect={prospect} disabled={trackingDisabled} onUpdate={onUpdate} />}
          {!brief ? (
            !researching && prospect.status !== "researching" && <div className="rounded-2xl border border-dashed border-line2 bg-panel px-6 py-10 text-center">
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-inkmuted">This lead has no research brief yet. Run research to check fit, gather sources and prepare an email.</p>
              <Button className="mt-4" onClick={onResearch} disabled={trackingDisabled}>Research this lead · 1 brief</Button>
            </div>
          ) : (
            <div className="space-y-6">
              {brief.olderResults ? <p>Using older results.</p> : brief.usingBackup && <p>Using a backup source.</p>}
              {brief.generationMode === "evidence-only" && (
                <p role="status" className="rounded-lg border border-goldline bg-goldsoft p-3 text-sm">
                  Brief pending. Review the saved evidence below. No research credit has been used.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-3">
                <div><p className="text-sm font-medium">Research confidence</p>
                  <p className="text-xs text-inkmuted">{brief.generationMode === "evidence-only" ? "Low · evidence only" :
                    !brief.sources?.length ? "Low · no linked sources" :
                    brief.sources.some(s => s.date && Number.isFinite(Date.parse(s.date)) && Date.now() - Date.parse(s.date) < 90 * 86400000 && Date.parse(s.date) <= Date.now())
                      ? "Recent source available · review relevance" : "Limited freshness · check sources or refresh"}</p>
                </div>
                <Button size="sm" variant="outline" disabled={trackingDisabled || researching} onClick={onResearch}>Refresh research</Button>
              </div>
              <ClassicResearchBrief prospect={{...prospect,sellerOffer}} brief={brief} emailEditor={<BriefEmailEditor key={prospect.id} campaignId={prospect.campaignId} prospectId={prospect.id} suggestion={brief.emailDraft} canGenerate={!trackingDisabled && ["researched", "contacted", "qualified"].includes(prospect.status)} onChanged={onOutreachChanged} />}/>
              <CallWorkspace key={prospect.id} prospect={prospect} disabled={trackingDisabled} onUpdate={onUpdate} />

            </div>
          )}
            </div>

            <aside className="min-w-0 space-y-7" aria-label="Lead tracking">
              <section className="rounded-2xl border border-line bg-panel p-4">
                <ProspectTracking key={prospect.id} prospect={prospect} disabled={trackingDisabled} onUpdate={onUpdate} onPhoneImported={onPhoneImported} />
              </section>

              {/* Contact meta */}
              <section className="rounded-2xl border border-line bg-panel p-4">
                <p className="mono-label text-[9px]">CONTACT DETAILS</p>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs">
                  {prospect.email && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <MetaItem icon={<Mail className="h-3 w-3" />} label="Email" value={prospect.email} />
                      {publicEmailSource(prospect.notes) && <PublicEmailChip sourceHost={publicEmailSource(prospect.notes)} />}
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
              <section className="rounded-2xl border border-line bg-panel p-4">
                <p className="mono-label text-[9px]">ACTIVITY TIMELINE</p>
                <div className="mt-3">
                  {activity === null ? (
                    <div className="flex justify-center py-5">
                      <Spinner className="text-gold" />
                    </div>
                  ) : activity.length === 0 ? (
                    <p className="py-1 text-xs text-inkfaint">No activity recorded for this lead yet.</p>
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
            </aside>
          </div>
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
