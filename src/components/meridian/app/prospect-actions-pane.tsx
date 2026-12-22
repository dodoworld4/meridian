"use client";

import { useState } from "react";
import { Bookmark, BookmarkCheck, Check, ChevronDown, Copy, Link2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, parseBrief, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { buildBriefLedger, safePublicUrl } from "@/lib/prospect-view";
import { BriefEmailEditor } from "./brief-email-editor";
import { ProspectOutcome, ProspectTargetEvidence } from "./prospect-intelligence";
import { ProspectContact } from "./prospect-tracking";
import { SourceLedger } from "./source-ledger";
import { StatusBadge } from "./ui-bits";
import { cn } from "@/lib/utils";

const PIPELINE = [
  ["researched", "Researched"],
  ["contacted", "Contacted"],
  ["qualified", "Qualified"],
  ["archived", "Archived"],
] as const;

type Draft = { subject: string; body: string };

function CopyEmailButton({ campaignId, prospectId, draft }: { campaignId: string; prospectId: string; draft: Draft | null }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
      setCopied(true);
      void api.trackEvent("draft_copied", { prospect_id: prospectId, campaign_id: campaignId, kind: "suggested" });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <>
      <Button className="hx-glow mt-2.5 w-full" disabled={!draft} onClick={() => void copy()} aria-label={draft ? `Copy email draft: ${draft.subject}` : "Copy email draft (available after research)"}>
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        {copied ? "Email copied" : "Copy email"}
      </Button>
      {draft ? (
        <p className="mt-2 truncate font-mono text-[10.5px] text-inkfaint" title={draft.subject}>Subject: {draft.subject}</p>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-inkmuted">The email draft appears here once the brief is ready.</p>
      )}
    </>
  );
}

function Section({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={cn("border-b border-line p-4 last:border-b-0", className)}>
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-inkfaint">{label}</p>
      {children}
    </section>
  );
}

type Props = {
  prospect: ProspectDto | null;
  researching: boolean;
  saving: boolean;
  canEdit: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onResearch: () => void;
  onWatch: () => void;
};

export default function ProspectActionsPane({ prospect, researching, saving, canEdit, onUpdate, onResearch, onWatch }: Props) {
  if (!prospect) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-inkfaint">Next step</p>
        <p className="mx-auto mt-2 max-w-[15rem] text-sm leading-relaxed text-inkmuted">
          Select a prospect and the next step — copy the email, edit the draft and move the lead — appears here.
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
  const suggested = brief?.emailDraft;
  const draft: Draft | null = suggested?.subject && suggested?.body
    ? { subject: suggested.subject, body: suggested.body }
    : null;
  const lockedStatus = prospect.status === "researching";
  const busy = saving || researching || lockedStatus;
  const canGenerate = canEdit && ["researched", "contacted", "qualified"].includes(prospect.status);

  return (
    <div className="text-ink">
      {!canEdit && (
        <p className="border-b border-line bg-bg2/60 px-4 py-2.5 text-xs leading-relaxed text-inkmuted">
          View only — this lead belongs to a teammate. You can read the brief and copy the draft.
        </p>
      )}

      <Section label="Next step">
        <CopyEmailButton key={prospect.id} campaignId={prospect.campaignId} prospectId={prospect.id} draft={draft} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            disabled={!canEdit || saving || researching || lockedStatus}
            aria-pressed={Boolean(prospect.watchedAt)}
            onClick={onWatch}
          >
            {prospect.watchedAt ? <BookmarkCheck className="size-3.5" aria-hidden="true" /> : <Bookmark className="size-3.5" aria-hidden="true" />}
            {prospect.watchedAt ? "Watching" : "Watch"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            disabled={!canEdit || saving || researching || lockedStatus}
            onClick={onResearch}
          >
            <RefreshCw className={cn("size-3.5", researching && "animate-spin")} aria-hidden="true" />
            {researching ? "Researching…" : brief ? "Refresh brief" : "Research"}
          </Button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-inkfaint">Research and refreshes use 1 brief each. Imports and discovery never use briefs.</p>
      </Section>

      <Section label="Draft">
        <div className="mt-3">
          {brief ? (
            <BriefEmailEditor
              key={prospect.id}
              campaignId={prospect.campaignId}
              prospectId={prospect.id}
              suggestion={brief.emailDraft}
              canGenerate={canGenerate}
            />
          ) : (
            <p className="text-xs leading-relaxed text-inkmuted">Research this prospect to prepare a draft.</p>
          )}
        </div>
        {brief && (
          <details className="group mt-3 overflow-hidden rounded-lg border border-line bg-bg2/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs text-inkmuted focus-visible:outline-2 focus-visible:outline-ring">
              <span className="inline-flex items-center gap-1.5">
                <Link2 className="size-3.5 text-gold" aria-hidden="true" /> Evidence behind this draft
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-inkfaint">
                {ledger.observed.length} observed{ledger.gaps.length > 0 ? ` · ${ledger.gaps.length} gap${ledger.gaps.length === 1 ? "" : "s"}` : ""}
                <ChevronDown className="size-3 transition-transform group-open:rotate-180" aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-line bg-panel">
              <SourceLedger
                items={ledger.observed}
                label="Observed evidence behind this draft"
                compact
                empty="No source-linked claims yet. Verify the draft before sending."
              />
            </div>
          </details>
        )}
      </Section>

      <Section label="Pipeline">
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Set pipeline stage">
          {PIPELINE.map(([value, label]) => {
            const active = prospect.status === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                disabled={!canEdit || busy}
                onClick={() => {
                  if (active || busy) return;
                  void onUpdate({ status: value }).catch(() => undefined);
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50",
                  active ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-panel text-inkmuted hover:border-line2 hover:text-ink",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-xs text-inkmuted">
          <span>Current stage</span>
          <StatusBadge status={prospect.status} />
        </div>
      </Section>

      <Section label="Feedback">
        <ProspectOutcome prospect={prospect} onUpdate={onUpdate} disabled={!canEdit || busy} />
        <ProspectTargetEvidence prospect={prospect} />
      </Section>

      <Section label="Contact">
        <div className="mt-2">
          <ProspectContact
            key={prospect.id}
            prospect={prospect}
            disabled={!canEdit || busy}
            onUpdate={onUpdate}
          />
        </div>
      </Section>
    </div>
  );
}
