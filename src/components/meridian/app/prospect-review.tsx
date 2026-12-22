"use client";

import { EvidenceText } from "@/components/meridian/evidence-text";
import { useEffect, useId, useRef } from "react";
import { ArrowUpRight, Bookmark, FileText, Link2, Mail, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConstraintCheckNote, PublicEmailChip, ScoreChip, StatusBadge, publicEmailSource } from "@/components/meridian/app/ui-bits";
import { BriefEmailEditor } from "./brief-email-editor";
import { ProspectTracking } from "@/components/meridian/app/prospect-tracking";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { api, parseBrief, type ProspectDto, type ProspectPatch } from "@/lib/client-api";

export function safePublicUrl(value: string | null | undefined) {
  try {
    if (typeof value !== "string") return null;
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function textValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  saving: boolean;
  onResearch: () => void;
  onWatch: () => void;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
};

export default function ProspectReview({ prospect, loading, researching, saving, onResearch, onWatch, onUpdate }: Props) {
  const detail = useRef<HTMLDivElement>(null);
  const sectionId = useId();
  const openedBriefId = prospect && prospect.briefJson && !prospect.briefPending ? prospect.id : null;
  useEffect(() => {
    if (openedBriefId) void api.trackEvent("brief_opened", { prospect_id: openedBriefId });
  }, [openedBriefId]);
  if (loading) return <div className="p-6"><p role="status" className="text-sm text-inkmuted">Opening prospect…</p><div className="workspace-scan mt-3" aria-hidden="true" /></div>;
  if (!prospect) return (
    <div className="p-6">
      <Users className="size-5 text-gold" aria-hidden />
      <h2 className="mt-4 text-lg font-semibold text-ink">Review a prospect</h2>
      <p className="mt-2 text-sm leading-relaxed text-inkmuted">Select a person to see their role, supporting sources, and available outreach draft.</p>
    </div>
  );

  const brief = parseBrief(prospect.briefJson);
  const scoreReasoning = textValue(brief?.scoreReasoning);
  const whyCallNow = textValue(brief?.whyCallNow);
  const profile = safePublicUrl(prospect.linkedinUrl);
  const website = safePublicUrl(prospect.website);
  const importSource = safePublicUrl(prospect.sourceUrl);
  const emailSource = publicEmailSource(prospect.notes);
  const sources = (Array.isArray(brief?.sources) ? brief.sources : []).flatMap((source) => {
    const url = safePublicUrl(source?.url);
    return url ? [{ url, title: textValue(source.title), host: textValue(source.host), date: textValue(source.date), snippet: textValue(source.snippet) }] : [];
  });
  const links = new Map(sources.map((source) => [source.url, source]));
  if (importSource && !links.has(importSource)) {
    links.set(importSource, { title: "Prospect source", url: importSource, host: "", date: "", snippet: "" });
  }
  const role = [prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable";

  return (
    <div ref={detail} key={prospect.id} className="workspace-enter divide-y divide-line text-ink">
      <header className="workspace-review-heading space-y-4 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold tracking-tight">{prospect.name}</h2>
            <p className="mt-1 break-words text-sm text-inkmuted">{role}</p>
          </div>
          <ScoreChip score={prospect.score} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge status={prospect.status} />
          {profile && <a href={profile} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold underline underline-offset-4">Professional profile <ArrowUpRight size={13} aria-hidden /></a>}
          {website && <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold underline underline-offset-4">Company site <ArrowUpRight size={13} aria-hidden /></a>}
        </div>
        {prospect.email && (
          <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-inkmuted">
            <Mail size={14} className="shrink-0 text-gold" aria-hidden />
            <span className="break-all">{prospect.email}</span>
            {emailSource && <PublicEmailChip sourceHost={emailSource} />}
          </p>
        )}
        <ProspectTracking key={prospect.id} prospect={prospect} disabled={saving} onUpdate={onUpdate} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={researching} onClick={onResearch}><Search size={14} aria-hidden />{researching ? "Researching…" : brief ? "Refresh research" : "Research prospect"}</Button>
          <Button variant="outline" size="sm" disabled={saving} aria-pressed={Boolean(prospect.watchedAt)} onClick={onWatch}>
            <Bookmark size={14} aria-hidden /> {prospect.watchedAt ? "Watching" : "Watch"}
          </Button>
        </div>
        {researching && <ResearchProgress name={prospect.name} />}
        <p className="text-sm leading-relaxed text-inkmuted">Each brief covers one researched lead, including a refresh. Review fit and timing, open the evidence, then use the email draft as your starting point. A score is an assessment, not proof of buying intent.</p>
              <nav className="flex flex-wrap gap-2" aria-label="Research sections">
          {["Fit and timing", "Evidence", "Email draft"].map((label, index) => (
            <button key={label} type="button" className="rounded-full border border-line bg-panel px-3 py-1.5 text-xs text-inkmuted transition-colors hover:border-goldline hover:text-ink"
              onClick={() => {
                const section = detail.current?.querySelector<HTMLElement>('[data-review-section="' + index + '"]');
                section?.focus({ preventScroll: true });
                section?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}>{label}</button>
          ))}
        </nav>
      </header>
      {brief?.generationMode === "evidence-only" && <p role="status" className="m-4 rounded-lg border border-goldline bg-goldsoft p-3 text-sm">
        Preliminary source-only brief. Refresh research later for AI analysis. This preview uses no research credit.
      </p>}
      <section className="workspace-review-section space-y-3 p-5 sm:p-6" data-review-section="0" tabIndex={-1} aria-labelledby={sectionId + "-fit"}>
        <h3 id={sectionId + "-fit"} className="font-medium">Fit and timing</h3>
        {scoreReasoning && <p className="break-words text-sm leading-relaxed text-inkmuted">{scoreReasoning}</p>}
        {brief?.constraintCheck && <ConstraintCheckNote check={brief.constraintCheck} />}
        {whyCallNow && <div className="rounded-lg border border-goldline bg-goldsoft p-3">
          <p className="text-xs font-medium text-gold">AI interpretation · review against sources</p>
          <p className="mt-1 break-words text-sm leading-relaxed">{whyCallNow}</p>
        </div>}
        {!brief && <p className="text-sm text-inkmuted">Run research to assess this person against your campaign brief.</p>}
      </section>
      <div className="@container">
        <div className="grid divide-y divide-line @min-[620px]:grid-cols-2 @min-[620px]:divide-x @min-[620px]:divide-y-0">
      <section className="workspace-review-section min-w-0 space-y-3 p-5 sm:p-6" data-review-section="1" tabIndex={-1} aria-labelledby={sectionId + "-evidence"}>
        <h3 id={sectionId + "-evidence"} className="flex items-center gap-2 font-medium"><Link2 size={16} className="text-gold" aria-hidden /> Evidence</h3>
        {prospect.evidence && <div className="border-l-2 border-goldline pl-3"><EvidenceText>{prospect.evidence}</EvidenceText></div>}
        {links.size ? (
          <ul className="space-y-2">
            {[...links.values()].map((source) => <li className="rounded-lg border border-line bg-bg2 p-3" key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-words text-sm font-medium text-gold underline underline-offset-4">
                {source.title || source.host || "Open source"} <ArrowUpRight size={13} className="shrink-0" aria-hidden />
              </a>
              {(source.host || source.date) && <p className="mt-1 break-words text-xs text-inkmuted">{[source.host, source.date].filter(Boolean).join(" · ")}</p>}
              {source.snippet && <EvidenceText>{source.snippet}</EvidenceText>}
            </li>)}
          </ul>
        ) : <p className="text-sm text-inkmuted">No source links are attached to this prospect.</p>}
      </section>
      <section className="workspace-review-section min-w-0 space-y-3 p-5 sm:p-6" data-review-section="2" tabIndex={-1} aria-labelledby={sectionId + "-draft"}>
        <h3 id={sectionId + "-draft"} className="flex items-center gap-2 font-medium"><FileText size={16} className="text-gold" aria-hidden /> Email draft</h3>
        {brief && !links.size && <p className="text-sm text-inkmuted">No supporting links are attached. Verify claims before using the draft.</p>}
        {brief ? (
          <BriefEmailEditor key={prospect.id} campaignId={prospect.campaignId} prospectId={prospect.id} suggestion={brief.emailDraft} canGenerate={["researched", "contacted", "qualified"].includes(prospect.status)} />
        ) : <p className="text-sm text-inkmuted">Research this prospect to prepare a draft.</p>}
      </section>
        </div>
      </div>
    </div>
  );
}
