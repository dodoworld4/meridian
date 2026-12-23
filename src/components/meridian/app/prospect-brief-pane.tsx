"use client";

import { useEffect, useId } from "react";
import { FileText, Search, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, parseBrief, type ProspectDto } from "@/lib/client-api";
import { buildBriefLedger, safePublicUrl } from "@/lib/prospect-view";
import { CopyButton } from "@/components/meridian/app/ui-bits";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { SourceLedger, SourceLedgerCounts } from "@/components/meridian/app/source-ledger";
import { ProspectSignal } from "./prospect-intelligence";

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  canEdit: boolean;
  onResearch: () => void;
};

function textValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export default function ProspectBriefPane({ prospect, loading, researching, canEdit, onResearch }: Props) {
  const sectionId = useId();
  const openedBriefId = prospect && prospect.briefJson && !prospect.briefPending ? prospect.id : null;

  useEffect(() => {
    if (openedBriefId) void api.trackEvent("brief_opened", { prospect_id: openedBriefId });
  }, [openedBriefId]);

  if (loading && !prospect) {
    return (
      <div className="max-w-3xl px-5 py-5 sm:px-6">
        <p role="status" className="text-sm text-inkmuted">Opening brief…</p>
        <div className="workspace-scan mt-3" aria-hidden="true" />
      </div>
    );
  }

  if (!prospect) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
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
  const openers = (Array.isArray(brief?.callOpeners) ? brief.callOpeners : [])
    .map((opener) => ({ type: textValue(opener?.type), text: textValue(opener?.text) }))
    .filter((opener) => opener.text)
    .slice(0, 2);
  const pitchAngle = textValue(brief?.pitchAngle);
  const bestTime = textValue(brief?.bestTimeToCall);
  const hasBrief = Boolean(brief);

  return (
    <div key={prospect.id} className="workspace-enter min-w-0 px-4 py-4 sm:px-5">
      {researching && (
        <div className="mb-5">
          <ResearchProgress name={prospect.name} />
        </div>
      )}

      {brief?.generationMode === "evidence-only" && (
        <p role="status" className="mb-5 rounded-xl border border-goldline bg-goldsoft px-4 py-3 text-sm leading-relaxed text-ink">
          Preliminary source-only brief. Refresh research for the AI analysis — a refresh still uses one brief.
        </p>
      )}

      {!hasBrief ? (
        <div className="rounded-2xl border border-dashed border-line2 bg-bg2/40 px-5 py-10 text-center">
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
        <div className="space-y-4">
          <ProspectSignal prospect={prospect} />
          <div className={openers.length > 0 || pitchAngle ? "desk-record-grid" : undefined}>
          <div className="min-w-0 space-y-4">
          <section aria-labelledby={sectionId + "-why"}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
              <h3 id={sectionId + "-why"} className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Sparkles className="size-3.5 text-gold" aria-hidden="true" /> Why them, why now
              </h3>
              <SourceLedgerCounts ledger={ledger} />
            </div>
            <div className="overflow-hidden rounded-xl border border-line bg-panel">
              <SourceLedger
                items={ledger.whyNow}
                label="Why them, why now"
                empty="No evidence captured yet. Refresh research to rebuild the ledger."
              />
            </div>
          </section>

          {ledger.gaps.length > 0 && (
            <section aria-labelledby={sectionId + "-gaps"}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <h3 id={sectionId + "-gaps"} className="text-sm font-semibold text-ink">Gaps to verify before you mention them</h3>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-warning">
                  {ledger.gaps.length} to check
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-line bg-panel">
                <SourceLedger items={ledger.gaps} label="Gaps to verify" />
              </div>
            </section>
          )}

          </div>
          {(openers.length > 0 || pitchAngle) && (
            <section aria-labelledby={sectionId + "-opener"}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <h3 id={sectionId + "-opener"} className="text-sm font-semibold text-ink">Opener</h3>
                {bestTime && <span className="font-mono text-[10px] text-inkfaint">Best time · {bestTime}</span>}
              </div>
              <div className="space-y-2">
                {openers.map((opener, index) => (
                  <div key={index} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3">
                    <div className="min-w-0">
                      {opener.type && (
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">{opener.type}</span>
                      )}
                      <p className="mt-0.5 break-words text-sm leading-relaxed text-ink">{opener.text}</p>
                    </div>
                    <CopyButton text={opener.text} label="opener" />
                  </div>
                ))}
                {openers.length === 0 && pitchAngle && (
                  <p className="break-words rounded-xl border border-line bg-panel px-4 py-3 text-sm leading-relaxed text-ink">{pitchAngle}</p>
                )}
              </div>
            </section>
          )}
          </div>

          <p className="text-[11px] leading-relaxed text-inkfaint">
            Scores are an assessment, not proof of buying intent. Every OBSERVED claim links to its source; check the date and wording before you use it.
          </p>
        </div>
      )}
    </div>
  );
}
