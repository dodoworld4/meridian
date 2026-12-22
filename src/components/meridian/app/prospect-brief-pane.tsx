"use client";

import { useEffect, useId } from "react";
import { FileText, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, parseBrief, type ProspectDto } from "@/lib/client-api";
import { buildBriefLedger, safePublicUrl } from "@/lib/prospect-view";
import { CopyButton } from "@/components/meridian/app/ui-bits";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { DomainMark, SourceLedger, SourceLedgerCounts } from "@/components/meridian/app/source-ledger";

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
      <div className="px-5 py-5 sm:px-6">
        <p role="status" className="text-sm text-inkmuted">Opening brief…</p>
        <div className="workspace-scan mt-3" aria-hidden="true" />
      </div>
    );
  }

  if (!prospect) {
    return (
      <div className="px-5 py-8">
        <p className="max-w-sm text-sm leading-relaxed text-inkmuted">
          Select a person to open their brief — why them, why now, the sources behind each claim and the gaps to verify.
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
  const urgency = brief?.urgency ? brief.urgency[0].toUpperCase() + brief.urgency.slice(1) : null;
  const confidence = brief?.generationMode === "evidence-only"
    ? "Low · evidence only"
    : !sources.length
      ? "Low · no linked sources"
      : sources.some((s) => s.date && Number.isFinite(Date.parse(s.date)) && Date.now() - Date.parse(s.date) < 90 * 86400000 && Date.parse(s.date) <= Date.now())
        ? "Recent source available"
        : "Limited freshness";

  return (
    <div key={prospect.id} className="workspace-enter brief-container px-5 py-5 sm:px-6">
      {researching && (
        <div className="mb-5">
          <ResearchProgress name={prospect.name} />
        </div>
      )}

      {brief?.generationMode === "evidence-only" && (
        <p role="status" className="mb-4 rounded-xl border border-goldline bg-goldsoft px-4 py-3 text-[13px] leading-relaxed text-ink">
          Preliminary source-only brief. Refresh research for the AI analysis — a refresh still uses one brief.
        </p>
      )}

      {!hasBrief ? (
        <div className="rounded-2xl border border-dashed border-line2 bg-panel px-5 py-10 text-center">
          <span className="mx-auto grid size-10 place-items-center rounded-full border border-line bg-bg2 text-gold" aria-hidden="true">
            <FileText className="size-4" />
          </span>
          <h3 className="mt-3 text-base font-semibold tracking-tight text-ink">No brief yet</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-inkmuted">
            {prospect.briefPending
              ? "Research is queued for this prospect. The brief will appear here when it is ready."
              : "Research this prospect to assemble a source-linked brief: fit, timing, gaps and an opener. One brief covers one researched lead, including a refresh."}
          </p>
          {!prospect.briefPending && canEdit && (
            <Button className="mt-4" disabled={researching} onClick={onResearch}>
              <Search className="size-4" aria-hidden="true" /> {researching ? "Researching…" : "Research prospect"}
            </Button>
          )}
          {!canEdit && <p className="mt-3 text-xs text-inkmuted">View only — a teammate owns this lead.</p>}
        </div>
      ) : (
        <div className="brief-grid">
          <div className="brief-fit">
            <section className="desk-panel-flat p-4" aria-label="Brief snapshot">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="mono-label">Fit score</p>
                  <p className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="desk-num text-[32px]">{prospect.score > 0 ? prospect.score : "—"}</span>
                    <span className="font-mono text-[10px] text-inkfaint">/100</span>
                  </p>
                </div>
                {urgency && (
                  <span className="rounded-full border border-goldline bg-goldsoft px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-gold2">
                    {urgency} priority
                  </span>
                )}
              </div>
              <div className="fit-track mt-2.5">
                <div className="fit-fill" style={{ width: `${Math.min(100, Math.max(0, prospect.score))}%` }} />
              </div>
              <dl className="mt-3.5 space-y-2 border-t border-line pt-3 text-[12px]">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-inkfaint">Evidence</dt>
                  <dd className="text-right font-medium text-ink">
                    {ledger.observed.length} observed · {ledger.inferred.length} inferred
                  </dd>
                </div>
                {ledger.gaps.length > 0 && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-inkfaint">To verify</dt>
                    <dd className="font-medium text-warning">{ledger.gaps.length} gap{ledger.gaps.length === 1 ? "" : "s"}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-inkfaint">Confidence</dt>
                  <dd className="text-right font-medium text-ink">{confidence}</dd>
                </div>
                {bestTime && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-inkfaint">Best time</dt>
                    <dd className="text-right font-medium text-ink">{bestTime}</dd>
                  </div>
                )}
              </dl>
            </section>
          </div>

          <div className="brief-main space-y-5">
            <section aria-labelledby={sectionId + "-why"}>
              <div className="overflow-hidden rounded-xl border border-line bg-panel">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <h3 id={sectionId + "-why"} className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    <Sparkles className="size-3.5 text-gold" aria-hidden="true" /> Why them, why now
                  </h3>
                  <SourceLedgerCounts ledger={ledger} />
                </div>
                <SourceLedger
                  items={ledger.whyNow}
                  label="Why them, why now"
                  empty="No evidence captured yet. Refresh research to rebuild the ledger."
                />
              </div>
            </section>

            {(openers.length > 0 || pitchAngle) && (
              <section aria-labelledby={sectionId + "-opener"} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id={sectionId + "-opener"} className="text-[13px] font-semibold text-ink">
                    Opener
                  </h3>
                  {bestTime && <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">Best time · {bestTime}</span>}
                </div>
                {openers.map((opener, index) => (
                  <div key={index} className="rounded-xl border border-goldline/70 bg-goldsoft/60 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-gold2">
                        {opener.type || `Opener ${index + 1}`}
                      </span>
                      <CopyButton text={opener.text} label="opener" />
                    </div>
                    <p className="mt-1 break-words text-[14px] leading-relaxed text-ink">&ldquo;{opener.text}&rdquo;</p>
                  </div>
                ))}
                {openers.length === 0 && pitchAngle && (
                  <p className="break-words rounded-xl border border-line bg-panel px-4 py-3 text-[13px] leading-relaxed text-ink">{pitchAngle}</p>
                )}
                {openers.length > 0 && pitchAngle && (
                  <p className="px-0.5 text-[12px] leading-relaxed text-inkmuted">
                    <span className="font-semibold text-ink">Angle:</span> {pitchAngle}
                  </p>
                )}
              </section>
            )}

            {ledger.gaps.length > 0 && (
              <section aria-labelledby={sectionId + "-gaps"}>
                <div className="overflow-hidden rounded-xl border border-warning/25 bg-[color-mix(in_srgb,var(--warning)_5%,var(--panel))]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/20 px-4 py-3">
                    <h3 id={sectionId + "-gaps"} className="text-[13px] font-semibold text-ink">
                      Gaps to verify before you mention them
                    </h3>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-warning">
                      {ledger.gaps.length} to check
                    </span>
                  </div>
                  <SourceLedger items={ledger.gaps} label="Gaps to verify" compact />
                </div>
              </section>
            )}
          </div>

          <div className="brief-extra space-y-3">
            <section className="desk-panel-flat p-4" aria-label="Sources">
              <div className="flex items-center justify-between gap-2">
                <p className="mono-label">Sources</p>
                <span className="font-mono text-[9.5px] text-inkfaint">{sources.length}</span>
              </div>
              {sources.length ? (
                <ul className="mt-2.5 space-y-2.5">
                  {sources.slice(0, 6).map((source, index) => (
                    <li key={source.url || index} className="min-w-0">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-start gap-2 rounded focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span className="mt-0.5"><DomainMark label={source.host || source.title || source.url} /></span>
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-medium text-ink transition-colors group-hover:text-gold">
                            {source.title || source.host || "Research source"}
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-[9.5px] text-inkfaint">
                            {source.host}{source.date ? ` · ${source.date}` : ""}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[12px] leading-relaxed text-inkmuted">
                  No source links attached. Verify claims before you use them in outreach.
                </p>
              )}
              {sources.length > 6 && (
                <p className="mt-2.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">
                  +{sources.length - 6} more sources
                </p>
              )}
            </section>
            <p className="px-0.5 text-[10.5px] leading-relaxed text-inkfaint">
              Scores are an assessment, not proof of buying intent. Every OBSERVED claim links to its source; check the date and wording before you use it.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
