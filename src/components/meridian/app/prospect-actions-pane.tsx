"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, Link2, Search } from "lucide-react";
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
export type ActionsTab = "outreach" | "pipeline";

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
      <Button
        className="hx-glow h-10 w-full sm:w-auto sm:min-w-56"
        disabled={!draft}
        onClick={() => void copy()}
        aria-label={draft ? `Copy email draft: ${draft.subject}` : "Copy email draft (available after research)"}
      >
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

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5 first:border-t-0 sm:px-6">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-inkmuted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

type Props = {
  prospect: ProspectDto | null;
  tab: ActionsTab;
  researching: boolean;
  saving: boolean;
  canEdit: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onResearch: () => void;
};

export default function ProspectActionsPane({ prospect, tab, researching, saving, canEdit, onUpdate, onResearch }: Props) {
  if (!prospect) {
    return (
      <div className="px-5 py-8 text-center">
        <p className="mx-auto max-w-[17rem] text-sm leading-relaxed text-inkmuted">
          Select a prospect to manage their email draft, pipeline stage and contact details.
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

  if (tab === "outreach") {
    return (
      <div key={prospect.id} className="workspace-enter max-w-3xl">
        {!canEdit && (
          <p className="border-b border-line bg-bg2/60 px-5 py-2.5 text-xs leading-relaxed text-inkmuted sm:px-6">
            View only — this lead belongs to a teammate. You can read the brief and copy the draft.
          </p>
        )}
        <Block title="Suggested email" hint="Copy the brief's draft, or edit the campaign draft below before you send.">
          <CopyEmailButton key={prospect.id} campaignId={prospect.campaignId} prospectId={prospect.id} draft={draft} />
          <p className="mt-2 text-[11px] leading-relaxed text-inkfaint">
            Research and refreshes use 1 brief each. Imports and discovery never use briefs.
          </p>
        </Block>

        <Block title="Draft" hint={brief ? "Check the sources while you write. Saved edits appear in the campaign's Email drafts tab." : undefined}>
          {brief ? (
            <BriefEmailEditor
              key={prospect.id}
              campaignId={prospect.campaignId}
              prospectId={prospect.id}
              suggestion={brief.emailDraft}
              canGenerate={canGenerate}
            />
          ) : prospect.briefPending ? (
            <p className="text-sm leading-relaxed text-inkmuted">Research is queued. The draft will be ready when the brief is.</p>
          ) : (
            <div className="rounded-xl border border-dashed border-line2 bg-bg2/40 px-4 py-6 text-center">
              <p className="text-sm text-inkmuted">Research this prospect to prepare a draft.</p>
              {canEdit && (
                <Button className="mt-3" size="sm" disabled={researching} onClick={onResearch}>
                  <Search className="size-3.5" aria-hidden="true" /> {researching ? "Researching…" : "Research prospect"}
                </Button>
              )}
            </div>
          )}
        </Block>

        {brief && (
          <Block title="Evidence behind this draft">
            <details className="group overflow-hidden rounded-xl border border-line bg-bg2/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-inkmuted focus-visible:outline-2 focus-visible:outline-ring">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="size-3.5 text-gold" aria-hidden="true" /> Show observed claims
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
          </Block>
        )}
      </div>
    );
  }

  return (
    <div key={prospect.id} className="workspace-enter max-w-3xl">
      {!canEdit && (
        <p className="border-b border-line bg-bg2/60 px-5 py-2.5 text-xs leading-relaxed text-inkmuted sm:px-6">
          View only — this lead belongs to a teammate.
        </p>
      )}
      <Block title="Stage" hint="Move the lead as the conversation progresses.">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Set pipeline stage">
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
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50",
                  active ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-panel text-inkmuted hover:border-line2 hover:text-ink",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-inkmuted">
          <span>Current stage</span>
          <StatusBadge status={prospect.status} />
        </div>
      </Block>

      <Block title="Lead outcome" hint="Record what happened so the next call starts informed.">
        <ProspectOutcome prospect={prospect} onUpdate={onUpdate} disabled={!canEdit || busy} />
        <ProspectTargetEvidence prospect={prospect} />
      </Block>

      <Block title="Contact details">
        <ProspectContact
          key={prospect.id}
          prospect={prospect}
          disabled={!canEdit || busy}
          onUpdate={onUpdate}
        />
      </Block>
    </div>
  );
}
