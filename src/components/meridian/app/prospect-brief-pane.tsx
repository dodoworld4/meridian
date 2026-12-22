"use client";

import { useEffect, useId } from "react";
import { ArrowUpRight, Bookmark, Clock3, FileText, Mail, Search, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, parseBrief, type ProspectDto } from "@/lib/client-api";
import { buildBriefLedger, fitTier, hostOf, safePublicUrl, timeAgo } from "@/lib/prospect-view";
import { PublicEmailChip, StatusBadge, publicEmailSource, CopyButton } from "@/components/meridian/app/ui-bits";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { SourceLedger, SourceLedgerCounts } from "@/components/meridian/app/source-ledger";
import { cn } from "@/lib/utils";

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  canEdit: boolean;
  onResearch: () => void;
  /** Stacked inside the mobile sheet: let the sheet scroll instead of the pane. */
  stacked?: boolean;
};

function textValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function FitChip({ score }: { score: number }) {
  const fit = fitTier(score);
  const scored = fit.letter !== "—";
  return (
    <span
      title={scored ? `Fit tier ${fit.letter}, score ${score} of 100` : "Not researched yet"}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] font-semibold",
        scored ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-bg2 text-inkfaint",
      )}
    >
      {scored ? `Fit ${fit.letter}` : fit.label}
      {scored && <>
        <span aria-hidden="true" className="opacity-50">·</span>
        {score}
      </>}
    </span>
  );
}

export default function ProspectBriefPane({ prospect, loading, researching, canEdit, onResearch, stacked = false }: Props) {
  const sectionId = useId();
  const openedBriefId = prospect && prospect.briefJson && !prospect.briefPending ? prospect.id : null;

  useEffect(() => {
    if (openedBriefId) void api.trackEvent("brief_opened", { prospect_id: openedBriefId });
  }, [openedBriefId]);

  if (loading && !prospect) {
    return (
      <div className={cn("flex flex-col p-5 sm:p-6", !stacked && "min-h-0 flex-1")}>
        <p role="status" className="text-sm text-inkmuted">Opening brief…</p>
        <div className="workspace-scan mt-3" aria-hidden="true" />
      </div>
    );
  }

  if (!prospect) {
    return (
      <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", !stacked && "min-h-0 flex-1")}>
        <span className="grid size-10 place-items-center rounded-full border border-line bg-bg2 text-inkfaint" aria-hidden="true">
          <Users className="size-4" />
        </span>
        <h2 className="mt-4 text-base font-semibold tracking-tight text-ink">Select a person to open their brief</h2>
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-inkmuted">
          The brief shows why them, why now, the sources behind each claim and the gaps to verify before you write.
        </p>
      </div>
    );
  }

  const brief = parseBrief(prospect.briefJson);
  const sources = (Array.isArray(brief?.sources) ? brief.sources : []).flatMap((source) => {
    const url = safePublicUrl(source?.url);
    return url ? [{ ...source, url }] : [];
  });
  const ledger = buildBriefLedger(brief, sources, { hasEmail: Boolean(prospect.email) });
  const profile = safePublicUrl(prospect.linkedinUrl);
  const website = safePublicUrl(prospect.website);
  const emailSource = publicEmailSource(prospect.notes);
  const role = [prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable";
  const openers = (Array.isArray(brief?.callOpeners) ? brief.callOpeners : [])
    .map((opener) => ({ type: textValue(opener?.type), text: textValue(opener?.text) }))
    .filter((opener) => opener.text)
    .slice(0, 2);
  const pitchAngle = textValue(brief?.pitchAngle);
  const bestTime = textValue(brief?.bestTimeToCall);
  const hasBrief = Boolean(brief);

  return (
    <div key={prospect.id} className={cn("workspace-enter flex flex-col", !stacked && "min-h-0 flex-1")}>
      <header className="workspace-review-heading flex-none border-b border-line px-5 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-inkfaint">Prospect brief</p>
            <h2 className="mt-1 break-words text-[22px] font-semibold leading-tight tracking-tight text-ink">{prospect.name}</h2>
            <p className="mt-1 break-words text-sm text-inkmuted">{role}</p>
          </div>
          <FitChip score={prospect.score} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={prospect.status} />
          {prospect.watchedAt && (
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] text-inkmuted">
              <Bookmark className="size-3 text-gold" aria-hidden="true" /> Watchlist
            </span>
          )}
          {profile && (
            <a
              href={profile}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] text-inkmuted transition-colors hover:border-line2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              LinkedIn <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          )}
          {website && (
            <a
              href={website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] text-inkmuted transition-colors hover:border-line2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              {hostOf(website) || "Company site"} <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-panel px-2.5 py-1 font-mono text-[10.5px] text-inkfaint">
            <Clock3 className="size-3" aria-hidden="true" /> Updated {timeAgo(prospect.updatedAt)}
          </span>
        </div>

        {prospect.email && (
          <p className="mt-3 flex min-w-0 flex-wrap items-center gap-2 text-sm text-inkmuted">
            <Mail className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
            <span className="break-all">{prospect.email}</span>
            {emailSource && <PublicEmailChip sourceHost={emailSource} />}
          </p>
        )}
      </header>

      <div className={cn("px-4 py-4 sm:px-5 sm:py-5", !stacked && "desk-scroll min-h-0 flex-1 overflow-y-auto")}>
        {researching && (
          <div className="mb-4">
            <ResearchProgress name={prospect.name} />
          </div>
        )}

        {brief?.generationMode === "evidence-only" && (
          <p role="status" className="mb-4 rounded-lg border border-goldline bg-goldsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
            Preliminary source-only brief. Refresh research for the AI analysis — a refresh still uses one brief.
          </p>
        )}

        {!hasBrief ? (
          <div className="rounded-xl border border-dashed border-line2 bg-bg2/40 px-5 py-8 text-center">
            <span className="mx-auto grid size-10 place-items-center rounded-full border border-line bg-panel text-gold" aria-hidden="true">
              <FileText className="size-4" />
            </span>
            <h3 className="mt-3 text-base font-semibold tracking-tight text-ink">No brief yet</h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-inkmuted">
              {prospect.briefPending
                ? "Research is queued for this prospect. The brief will appear here when it is ready."
                : "Research this prospect to assemble a source-linked brief: fit, timing, gaps and an opener. One brief covers one researched lead, including a refresh."}
            </p>
            {!prospect.briefPending && canEdit && (
              <Button className="hx-glow mt-4" disabled={researching} onClick={onResearch}>
                <Search className="size-4" aria-hidden="true" /> {researching ? "Researching…" : "Research prospect"}
              </Button>
            )}
            {!canEdit && <p className="mt-3 text-xs text-inkmuted">View only — a teammate owns this lead.</p>}
          </div>
        ) : (
          <div className="space-y-3.5">
            <section aria-labelledby={sectionId + "-why"} className="overflow-hidden rounded-xl border border-line bg-panel">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
                <h3 id={sectionId + "-why"} className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                  <Sparkles className="size-3.5 text-gold" aria-hidden="true" /> Why them, why now
                </h3>
                <SourceLedgerCounts ledger={ledger} />
              </header>
              <SourceLedger
                items={ledger.whyNow}
                label="Why them, why now"
                empty="No evidence captured yet. Refresh research to rebuild the ledger."
              />
            </section>

            {ledger.gaps.length > 0 && (
              <section aria-labelledby={sectionId + "-gaps"} className="overflow-hidden rounded-xl border border-line bg-panel">
                <header className="border-b border-line px-3.5 py-2.5">
                  <h3 id={sectionId + "-gaps"} className="text-[13px] font-semibold text-ink">Gaps to verify before you mention them</h3>
                </header>
                <SourceLedger items={ledger.gaps} label="Gaps to verify" />
              </section>
            )}

            {(openers.length > 0 || pitchAngle) && (
              <section aria-labelledby={sectionId + "-opener"} className="overflow-hidden rounded-xl border border-line bg-panel">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
                  <h3 id={sectionId + "-opener"} className="text-[13px] font-semibold text-ink">Opener</h3>
                  {bestTime && <span className="font-mono text-[10px] text-inkfaint">Best time · {bestTime}</span>}
                </header>
                <div className="space-y-2 px-3.5 py-3">
                  {openers.map((opener, index) => (
                    <div key={index} className="flex items-start justify-between gap-3 rounded-lg border border-line bg-bg2/40 px-3 py-2.5">
                      <div className="min-w-0">
                        {opener.type && <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">{opener.type}</span>}
                        <p className="mt-0.5 break-words text-[13px] leading-relaxed text-ink">{opener.text}</p>
                      </div>
                      <CopyButton text={opener.text} label="opener" />
                    </div>
                  ))}
                  {openers.length === 0 && pitchAngle && (
                    <p className="break-words rounded-lg border border-line bg-bg2/40 px-3 py-2.5 text-[13px] leading-relaxed text-ink">{pitchAngle}</p>
                  )}
                </div>
              </section>
            )}

            <p className="px-1 text-[11px] leading-relaxed text-inkfaint">
              Scores are an assessment, not proof of buying intent. Every OBSERVED claim links to its source; check the date and wording before you use it.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
