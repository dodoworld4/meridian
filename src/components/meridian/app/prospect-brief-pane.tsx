"use client";

import { useEffect, useId, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Copy, FileText, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, parseBrief, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { fitTier, hostOf, safePublicUrl } from "@/lib/prospect-view";
import { outcomeLabels, type TargetCandidate } from "@/lib/campaign-intelligence";
import {
  buildCallScript,
  buildGatekeeperLine,
  buildVoicemailLine,
  CALL_RESULT_LABELS,
  formatDay,
  hasAssessment,
  resolveSignal,
  scriptToText,
  type ScriptInput,
} from "@/lib/brief-script";
import { CopyButton } from "@/components/meridian/app/ui-bits";
import { ResearchProgress } from "@/components/meridian/app/research-progress";
import { cn } from "@/lib/utils";

const SHOW_EMAIL_DRAFTS = false;

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  canEdit: boolean;
  saving: boolean;
  painPoints: string[];
  onResearch: () => void;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
};

function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatDateTime(iso: string): string {
  const time = Date.parse(iso);
  return Number.isFinite(time)
    ? new Date(time).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
}

function localInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/* ---------------- Identity strip ---------------- */

const PRIORITY: Record<string, { label: string; className: string }> = {
  hot: { label: "Priority: hot", className: "border-goldline bg-goldsoft text-gold2" },
  warm: { label: "Priority: warm", className: "border-line2 bg-bg2 text-inkmuted" },
  cold: { label: "Priority: cold", className: "border-line bg-bg2 text-inkfaint" },
};

function PriorityChip({ tier }: { tier: string }) {
  const meta = PRIORITY[tier] ?? { label: "Not prioritized", className: "border-line bg-bg2 text-inkfaint" };
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 text-[10.5px] font-semibold", meta.className)}>
      {meta.label}
    </span>
  );
}

function FitChip({ score }: { score: number }) {
  const fit = fitTier(score);
  const scored = fit.letter !== "—";
  return (
    <span
      title={scored ? `Fit tier ${fit.letter}, score ${score} of 100` : "Not researched yet"}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2.5 font-mono text-[10.5px] font-semibold",
        scored ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-bg2 text-inkfaint",
      )}
    >
      {scored ? `Fit ${fit.letter} · ${score}` : "Not scored"}
    </span>
  );
}

/* ---------------- Copy action ---------------- */

function CopyAction({ text, label, disabled, campaignId, prospectId }: {
  text: string;
  label: string;
  disabled?: boolean;
  campaignId: string;
  prospectId: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-10"
      disabled={disabled || !text}
      aria-label={disabled ? `${label} (available after research)` : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          void api.trackEvent("draft_copied", { prospect_id: prospectId, campaign_id: campaignId, kind: label.toLowerCase() });
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

/* ---------------- Log outcome ---------------- */

type OutcomeAction = { key: string; label: string; patch?: ProspectPatch };

const OUTCOME_ACTIONS: OutcomeAction[] = [
  { key: "connected", label: "Connected", patch: { callResult: "connected" } },
  { key: "no_answer", label: "No answer", patch: { callResult: "no_answer" } },
  { key: "call_later", label: "Call later" },
  { key: "meeting_booked", label: "Meeting booked", patch: { outcome: "meeting_booked", callResult: "connected" } },
  { key: "not_a_fit", label: "Not a fit", patch: { outcome: "not_a_fit" } },
];

function OutcomeLog({ prospect, disabled, onUpdate }: {
  prospect: ProspectDto;
  disabled: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [askingDate, setAskingDate] = useState(false);
  const [date, setDate] = useState("");

  const blocked = disabled || prospect.status === "researching";
  const activeKey = prospect.outcome === "meeting_booked"
    ? "meeting_booked"
    : prospect.outcome === "not_a_fit"
      ? "not_a_fit"
      : prospect.lastCallResult === "connected"
        ? "connected"
        : prospect.lastCallResult === "no_answer"
          ? "no_answer"
          : prospect.lastCallResult === "follow_up" || prospect.followUpAt
            ? "call_later"
            : "";

  async function log(action: OutcomeAction, patch: ProspectPatch) {
    if (blocked || busy) return;
    setBusy(action.key); setError(""); setSaved("");
    try {
      await onUpdate(patch);
      setAskingDate(false);
      setDate("");
      setSaved(action.key);
      window.setTimeout(() => setSaved((current) => (current === action.key ? "" : current)), 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the outcome.");
    } finally {
      setBusy(null);
    }
  }

  function saveCallLater(event: React.FormEvent) {
    event.preventDefault();
    if (!date) return;
    void log(OUTCOME_ACTIONS[2], { callResult: "follow_up", followUpAt: new Date(date).toISOString() });
  }

  const savedLabel = OUTCOME_ACTIONS.find((action) => action.key === saved)?.label;

  return (
    <div className="min-w-0 space-y-2.5">
      <div role="group" aria-label="Log outcome" className="flex flex-wrap gap-1.5">
        {OUTCOME_ACTIONS.map((action) => {
          const active = activeKey === action.key;
          return (
            <button
              key={action.key}
              type="button"
              aria-pressed={active}
              disabled={blocked || busy !== null}
              onClick={() => {
                setError(""); setSaved("");
                if (action.key === "call_later") {
                  setAskingDate(true);
                  setDate(localInput(new Date(Date.now() + 86400000)));
                } else {
                  setAskingDate(false);
                  if (action.patch) void log(action, action.patch);
                }
              }}
              className={cn(
                "min-h-9 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50",
                active ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-panel text-inkmuted hover:border-line2 hover:text-ink",
              )}
            >
              {busy === action.key ? "Saving…" : action.label}
            </button>
          );
        })}
      </div>

      {askingDate && (
        <form onSubmit={saveCallLater} className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-bg2/50 px-3.5 py-3">
          <label className="grid min-w-0 gap-1 text-xs text-inkmuted">
            <span>Call back on</span>
            <Input
              type="datetime-local"
              value={date}
              min={localInput(new Date())}
              onChange={(event) => setDate(event.target.value)}
              required
              className="min-h-9"
            />
          </label>
          <Button type="submit" size="sm" className="min-h-9" disabled={busy !== null || !date}>
            {busy === "call_later" ? "Saving…" : "Save call later"}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="min-h-9" disabled={busy !== null} onClick={() => setAskingDate(false)}>
            Cancel
          </Button>
        </form>
      )}

      {savedLabel && <p role="status" className="text-xs text-inkmuted">Saved to this lead — {savedLabel}.</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-[11px] leading-relaxed text-inkfaint">
        Outcomes save to the lead. Copy actions only — nothing is sent automatically.
      </p>
    </div>
  );
}

/* ---------------- Collapsible section ---------------- */

function Collapsible({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-bg2/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 text-sm font-semibold text-ink">{title}</span>
        {meta && <span className="flex-none font-mono text-[10px] uppercase tracking-[0.08em] text-inkfaint">{meta}</span>}
        <ChevronDown aria-hidden="true" className={cn("size-4 flex-none text-inkfaint transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="border-t border-line px-4 py-3.5">{children}</div>}
    </section>
  );
}

/* ---------------- Main pane ---------------- */

export default function ProspectBriefPane({
  prospect,
  loading,
  researching,
  canEdit,
  saving,
  painPoints,
  onResearch,
  onUpdate,
}: Props) {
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
  const sourceByUrl = new Map(sources.map((source) => [source.url, source]));

  const signal = resolveSignal(brief, prospect.recentSignal);
  const scriptInput: ScriptInput = {
    name: prospect.name,
    title: prospect.title,
    company: prospect.company,
    email: prospect.email,
    brief,
    signal,
  };
  const script = buildCallScript(scriptInput);
  const scriptText = scriptToText(script, prospect.name, prospect.title, prospect.company);
  const voicemailLine = buildVoicemailLine(scriptInput);
  const gatekeeperLine = buildGatekeeperLine(scriptInput);

  const hasBrief = Boolean(brief);
  const suggested = brief?.emailDraft;
  const draft = suggested?.subject && suggested?.body ? { subject: suggested.subject, body: suggested.body } : null;
  const emailText = draft ? `Subject: ${draft.subject}\n\n${draft.body}` : "";

  const whyText =
    textValue(brief?.pitchAngle) ||
    textValue(brief?.scoreReasoning) ||
    (prospect.score ? `Researched against your ICP — fit score ${prospect.score}.` : "Refresh research for the full fit assessment.");
  const whyNowAssessment = textValue(brief?.whyCallNow);
  const bestTime = textValue(brief?.bestTimeToCall);
  const icebreakers = (Array.isArray(brief?.icebreakers) ? brief.icebreakers : []).map(textValue).filter(Boolean).slice(0, 2);
  const pains = painPoints.map(textValue).filter(Boolean).slice(0, 2);

  /* Company facts: only claims the research run cited to a public source. */
  const citations = brief?.claimCitations ?? {};
  const accountFacts = Array.isArray(brief?.accountFacts) ? brief.accountFacts : [];
  const citedFacts = accountFacts.flatMap((fact, index) => {
    const claim = textValue(fact);
    if (!claim) return [];
    const entryList = citations[`accountFacts.${index}`];
    const href = (Array.isArray(entryList) ? entryList : [])
      .flatMap((entry) => (Array.isArray(entry?.sourceUrls) ? entry.sourceUrls : []))
      .map((url) => safePublicUrl(url))
      .find((url): url is string => Boolean(url));
    if (!href) return [];
    return [{ claim, href, host: hostOf(href) || "Source", date: sourceByUrl.get(href)?.date ?? "" }];
  });

  const website = safePublicUrl(prospect.website);
  const peopleKeywords = [prospect.company, prospect.title].filter(Boolean).join(" ");
  const peopleSearchUrl = peopleKeywords
    ? safePublicUrl(`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(peopleKeywords)}`)
    : null;
  const evidence = prospect.targetAccountEvidence;
  const evidenceContacts: NonNullable<TargetCandidate["email"]>[] = evidence
    ? [evidence.email, evidence.phone].filter((contact): contact is NonNullable<TargetCandidate["email"]> => Boolean(contact))
    : [];

  const scriptRows: { label: string; text: string }[] = [
    { label: "Opener", text: script.opener },
    { label: "Reason for calling", text: script.reason },
    ...script.questions.map((question, index) => ({ label: `Question ${index + 1}`, text: question })),
    { label: 'If they say: "we already have a process"', text: script.processReply },
    { label: 'If they say: "send me an email"', text: script.emailReply },
    { label: "Closing line", text: script.closing },
  ];

  return (
    <div key={prospect.id} className="workspace-enter min-w-0 max-w-3xl px-4 py-4 sm:px-5">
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
        <div className="space-y-5">
          {/* 1 — Name, title, company, priority, fit score */}
          <div className="rounded-xl border border-line bg-panel px-4 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="break-words text-[17px] font-semibold tracking-tight text-ink">{prospect.name}</h3>
              <PriorityChip tier={prospect.tier} />
              <FitChip score={prospect.score} />
            </div>
            <p className="mt-1 break-words text-sm text-inkmuted">
              {[prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable"}
            </p>
            {(prospect.outcome || prospect.lastCallResult || prospect.followUpAt) && (
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-inkfaint">
                {prospect.outcome && (
                  <span>Outcome · <span className="text-inkmuted">{outcomeLabels[prospect.outcome]}</span></span>
                )}
                {!prospect.outcome && prospect.lastCallResult && (
                  <span>Last call · <span className="text-inkmuted">{CALL_RESULT_LABELS[prospect.lastCallResult] ?? prospect.lastCallResult}</span></span>
                )}
                {prospect.followUpAt && (
                  <span>Follow-up · <span className="text-inkmuted">{formatDateTime(prospect.followUpAt)}</span></span>
                )}
              </p>
            )}
          </div>

          {/* 2 — Why this prospect (max 2 lines) */}
          <section aria-labelledby={sectionId + "-why"}>
            <h4 id={sectionId + "-why"} className="text-sm font-semibold text-ink">Why this prospect</h4>
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-inkmuted">{whyText}</p>
          </section>

          {/* 3 — Why now (signal, date, source link) */}
          <section aria-labelledby={sectionId + "-now"}>
            <h4 id={sectionId + "-now"} className="text-sm font-semibold text-ink">Why now</h4>
            {signal ? (
              <div className="mt-1.5 rounded-xl border border-line bg-panel px-4 py-3.5">
                <p className="break-words text-[13px] leading-relaxed text-ink">{signal.headline}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10.5px] text-inkfaint">
                  <span className="rounded border border-goldline bg-goldsoft px-1.5 font-semibold capitalize text-gold2">{signal.kind}</span>
                  <time dateTime={signal.date}>{formatDay(signal.date)}</time>
                  {safePublicUrl(signal.url) && (
                    <a
                      href={safePublicUrl(signal.url) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {hostOf(signal.url) || "source"} <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-1.5 rounded-xl border border-line bg-panel px-4 py-3.5">
                <p className="text-[13px] font-medium text-ink">No recent signal found</p>
                {hasAssessment(whyNowAssessment) && (
                  <p className="mt-1.5 break-words text-[13px] leading-relaxed text-inkmuted">
                    <span className="mr-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-inkfaint">AI assessment</span>
                    {whyNowAssessment}
                  </p>
                )}
                <p className="mt-1.5 text-xs leading-relaxed text-inkfaint">The script below is written around the role, not the news.</p>
              </div>
            )}
          </section>

          {/* 4 — Call script */}
          <section aria-labelledby={sectionId + "-script"} className="overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h4 id={sectionId + "-script"} className="text-sm font-semibold text-ink">Call script</h4>
              {bestTime && <span className="font-mono text-[10px] text-inkfaint">Best time · {bestTime}</span>}
            </div>
            <dl className="divide-y divide-line">
              {scriptRows.map((row) => (
                <div key={row.label} className="grid gap-1 px-4 py-3">
                  <dt className="break-words font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">{row.label}</dt>
                  <dd className="break-words text-[13px] leading-relaxed text-ink">{row.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 5 — Actions */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <CopyAction text={scriptText} label="Copy script" campaignId={prospect.campaignId} prospectId={prospect.id} />
              {SHOW_EMAIL_DRAFTS && <CopyAction text={emailText} label="Copy email" disabled={!draft} campaignId={prospect.campaignId} prospectId={prospect.id} />}
            </div>
            <OutcomeLog prospect={prospect} disabled={!canEdit || saving || researching} onUpdate={onUpdate} />
          </div>

          {/* 6 — Collapsible sections */}
          <div className="space-y-2.5">
            <Collapsible title="About the company" meta={citedFacts.length ? `${Math.min(3, citedFacts.length)} sourced` : "no sources yet"}>
              {citedFacts.length ? (
                <ul className="space-y-2">
                  {citedFacts.slice(0, 3).map((fact) => (
                    <li key={fact.claim} className="flex items-start justify-between gap-3">
                      <span className="line-clamp-1 min-w-0 text-[13px] leading-relaxed text-ink" title={fact.claim}>{fact.claim}</span>
                      <a
                        href={fact.href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 flex flex-none items-center gap-1 font-mono text-[10px] text-inkfaint transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {fact.host}{fact.date ? ` · ${fact.date}` : ""} <ArrowUpRight className="size-3" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] leading-relaxed text-inkmuted">
                  No sourced company facts yet — verify on the company site
                  {website && (
                    <>
                      {" "}
                      (<a href={website} target="_blank" rel="noreferrer" className="underline transition-colors hover:text-gold">{hostOf(website) || "link"}</a>)
                    </>
                  )}
                  .
                </p>
              )}
            </Collapsible>

            <Collapsible title="Icebreaker" meta={icebreakers.length ? undefined : "none on file"}>
              {icebreakers.length ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-[13px] leading-relaxed text-ink">{icebreakers[0]}</p>
                  <CopyButton text={icebreakers[0]} label="icebreaker" />
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-inkmuted">No icebreaker on file — open with the reason for calling above.</p>
              )}
            </Collapsible>

            <Collapsible title="Likely pain points" meta="To confirm">
              {pains.length ? (
                <ul className="space-y-2">
                  {pains.map((pain) => (
                    <li key={pain} className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-5 flex-none items-center rounded border border-warning/30 bg-warning/10 px-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-warning">
                        To confirm
                      </span>
                      <span className="min-w-0 text-[13px] leading-relaxed text-ink">{pain}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] leading-relaxed text-inkmuted">No pain points on file — ask about their priorities on the call.</p>
              )}
            </Collapsible>

            <Collapsible title="Other people to contact" meta={evidenceContacts.length ? `${evidenceContacts.length} found` : undefined}>
              <div className="space-y-2 text-[13px] leading-relaxed">
                {evidenceContacts.length ? (
                  <div className="space-y-1.5">
                    {evidenceContacts.map((contact) => {
                      const href = safePublicUrl(contact.url);
                      return href ? (
                        <p key={contact.value} className="flex flex-wrap items-center gap-x-2">
                          <a href={href} target="_blank" rel="noreferrer" className="break-all text-ink underline transition-colors hover:text-gold">{contact.value}</a>
                          <span className="font-mono text-[10px] text-inkfaint">{contact.verification} when found</span>
                        </p>
                      ) : null;
                    })}
                  </div>
                ) : (
                  <p className="text-inkmuted">No other contacts were found during research.</p>
                )}
                {peopleSearchUrl && (
                  <p>
                    <a
                      href={peopleSearchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-inkmuted underline transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Find similar people on LinkedIn <ArrowUpRight className="size-3" aria-hidden="true" />
                    </a>
                  </p>
                )}
              </div>
            </Collapsible>

            <Collapsible title="Voicemail and gatekeeper lines">
              <div className="space-y-3">
                {[
                  ["If you get voicemail", voicemailLine],
                  ["If a gatekeeper answers", gatekeeperLine],
                ].map(([label, line]) => (
                  <div key={label} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-inkfaint">{label}</p>
                      <p className="mt-0.5 break-words text-[13px] leading-relaxed text-ink">{line}</p>
                    </div>
                    <CopyButton text={line} label="line" />
                  </div>
                ))}
              </div>
            </Collapsible>

            {SHOW_EMAIL_DRAFTS &&             <Collapsible title="Follow-up email draft" meta={draft ? "copy only" : undefined}>
              {draft ? (
                <div className="space-y-2">
                  <p className="break-words text-[13px] font-semibold text-ink">{draft.subject}</p>
                  <p className="whitespace-pre-line break-words text-[13px] leading-relaxed text-inkmuted">{draft.body}</p>
                  <CopyButton text={emailText} label="email" />
                  <p className="text-[11px] leading-relaxed text-inkfaint">Sending stays manual — copy and send it yourself.</p>
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-inkmuted">No email draft yet — refresh research to generate one.</p>
              )}
            </Collapsible>}

            <Collapsible title="All sources" meta={sources.length ? String(sources.length) : "none yet"}>
              {sources.length ? (
                <ul className="divide-y divide-line">
                  {sources.map((source) => (
                    <li key={source.url} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-[13px] text-ink" title={source.title}>{source.title || source.host}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-inkfaint">
                          {source.host}{source.date ? ` · ${source.date}` : ""}
                        </p>
                      </div>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open source on ${source.host}`}
                        className="mt-0.5 flex-none text-inkfaint transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] leading-relaxed text-inkmuted">No sources captured yet — refresh research to rebuild the ledger.</p>
              )}
            </Collapsible>
          </div>

          <p className="text-[11px] leading-relaxed text-inkfaint">
            Scores are an assessment, not proof of buying intent. Sourced claims link to their source; check the date and wording before you use them.
          </p>
        </div>
      )}
    </div>
  );
}
