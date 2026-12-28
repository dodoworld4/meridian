"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Phone,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/meridian/app/ui-bits";
import { api, parseBrief, type ProspectDto, type ProspectPatch } from "@/lib/client-api";
import { buildCallScript, CALL_RESULT_LABELS, formatDay, hasAssessment, resolveSignal, scriptToText } from "@/lib/brief-script";
import { hostOf, safePublicUrl } from "@/lib/prospect-view";
import { cn } from "@/lib/utils";

interface QueueInspectorProps {
  prospectId: string | null;
  campaignName?: string;
  navigate: (hash: string) => void;
  onUpdated: (prospect: ProspectDto, advance?: boolean) => void;
  onResearchComplete: () => void;
}

function tierOf(score: number): "hot" | "warm" | "none" {
  if (score >= 85) return "hot";
  if (score >= 65) return "warm";
  return "none";
}

function CopyChip({ value, icon, label }: { value: string; icon: React.ReactNode; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          /* clipboard unavailable */
        }
      }}
      title={`Copy ${label || value}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-bgbg px-2 py-1 text-[11.5px] text-inkmuted transition-colors hover:border-line2 hover:bg-white hover:text-ink"
    >
      {copied ? <Check className="size-3 flex-none text-[var(--pos)]" /> : <span className="flex-none text-inkfaint">{icon}</span>}
      <span className="truncate">{copied ? "Copied" : label || value}</span>
    </button>
  );
}

/**
 * Live inline prospect brief & execution drawer for the Home workbench.
 * Lets reps inspect evidence, copy scripts/contacts, trigger AI research,
 * and log call outcomes directly without leaving the daily queue.
 */
export function QueueInspector({
  prospectId,
  campaignName,
  navigate,
  onUpdated,
  onResearchComplete,
}: QueueInspectorProps) {
  const [prospect, setProspect] = useState<ProspectDto | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [researching, setResearching] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [tab, setTab] = useState<"brief" | "script">("brief");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (!prospectId) return;
    let active = true;
    api
      .getProspect(prospectId)
      .then((res) => {
        if (!active) return;
        setProspect(res.prospect);
        setCanEdit(res.canEdit);
        setError("");
        setStatusMsg("");
        setLoadedId(prospectId);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load this prospect brief.");
        setLoadedId(prospectId);
      });
    return () => {
      active = false;
    };
  }, [prospectId]);

  const loading = Boolean(prospectId && loadedId !== prospectId);

  if (!prospectId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <p className="text-[13px] font-medium text-ink">Select a prospect</p>
        <p className="mt-1 max-w-[16rem] text-[12px] text-inkfaint">
          Use <kbd className="rounded border border-line bg-bgbg px-1 font-mono text-[10px]">↑</kbd>{" "}
          <kbd className="rounded border border-line bg-bgbg px-1 font-mono text-[10px]">↓</kbd> or click any row to inspect the brief and log outcomes inline.
        </p>
      </div>
    );
  }

  if (loading && prospect?.id !== prospectId) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 p-8 text-[12.5px] text-inkfaint">
        <Spinner className="size-3.5 text-gold" /> Loading brief…
      </div>
    );
  }

  if (error || !prospect) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <p className="text-[13px] text-inkmuted">{error || "Prospect unavailable."}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 h-7 text-xs"
          onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(prospectId)}&from=today`)}
        >
          Open in Prospects
        </Button>
      </div>
    );
  }

  const brief = parseBrief(prospect.briefJson);
  const signal = resolveSignal(brief, prospect.recentSignal);
  const signalUrl = safePublicUrl(signal?.url);
  const script = buildCallScript({
    name: prospect.name,
    title: prospect.title,
    company: prospect.company,
    email: prospect.email,
    brief,
    signal,
  });
  const hasBrief = Boolean(prospect.briefJson && !prospect.briefPending);
  const whyNow = brief?.whyCallNow && hasAssessment(brief.whyCallNow) ? brief.whyCallNow : null;
  const whyFit = brief?.scoreReasoning || brief?.pitchAngle || null;
  const emailDraft = brief?.emailDraft || null;

  async function applyPatch(patch: ProspectPatch, message: string, advance = false) {
    if (!prospect || saving || !canEdit) return;
    setSaving(true);
    setStatusMsg("");
    try {
      const { prospect: updated } = await api.updateProspect(prospect.id, patch);
      setProspect(updated);
      setStatusMsg(message);
      onUpdated(updated, advance);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not update prospect.");
    } finally {
      setSaving(false);
    }
  }

  async function runResearch() {
    if (!prospect || researching || !canEdit) return;
    setResearching(true);
    setStatusMsg("Starting AI research…");
    try {
      const { job, campaignId } = await api.researchProspect(prospect.id);
      for (;;) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
        const { job: current } = await api.researchStatus(campaignId);
        if (!current || current.id !== job.id || current.nextRunAt || !["queued", "running"].includes(current.status)) {
          break;
        }
      }
      const res = await api.getProspect(prospect.id);
      setProspect(res.prospect);
      setStatusMsg("Brief updated.");
      onResearchComplete();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Research failed.");
    } finally {
      setResearching(false);
    }
  }

  function scheduleDays(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(10, 0, 0, 0);
    return d.toISOString();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Inspector Header */}
      <div className="flex-none border-b border-line px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-ink">{prospect.name}</h2>
              <span className="md-score" data-tier={tierOf(prospect.score)}>
                {prospect.score > 0 ? prospect.score : "—"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-inkmuted">
              {[prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role unavailable"}
            </p>
            {campaignName && (
              <p className="mt-1 truncate text-[11px] text-inkfaint">{campaignName}</p>
            )}
          </div>
          <div className="flex flex-none items-center gap-1">
            {canEdit && (
              <button
                type="button"
                onClick={() => void applyPatch({ watched: !prospect.watchedAt }, prospect.watchedAt ? "Removed from watchlist." : "Saved to watchlist.")}
                aria-label={prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
                className={cn(
                  "grid size-7 place-items-center rounded-md border transition-colors",
                  prospect.watchedAt
                    ? "border-goldline bg-goldsoft text-gold"
                    : "border-transparent text-inkfaint hover:border-line hover:bg-bgbg hover:text-ink",
                )}
              >
                <Bookmark className="size-3.5" fill={prospect.watchedAt ? "currentColor" : "none"} />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`#/app/prospects?open=${encodeURIComponent(prospect.id)}&from=today`)}
              title="Open full workspace view"
              className="grid size-7 place-items-center rounded-md border border-transparent text-inkfaint transition-colors hover:border-line hover:bg-bgbg hover:text-ink"
            >
              <ArrowUpRight className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Contact & quick-copy chips */}
        {(prospect.email || prospect.phone || prospect.linkedinUrl) && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {prospect.email && <CopyChip value={prospect.email} icon={<Mail className="size-3" />} />}
            {prospect.phone && <CopyChip value={prospect.phone} icon={<Phone className="size-3" />} />}
            {prospect.linkedinUrl && safePublicUrl(prospect.linkedinUrl) && (
              <a
                href={safePublicUrl(prospect.linkedinUrl) ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-line bg-bgbg px-2 py-1 text-[11.5px] text-inkmuted transition-colors hover:border-line2 hover:bg-white hover:text-ink"
              >
                LinkedIn <ExternalLink className="size-2.5 text-inkfaint" />
              </a>
            )}
          </div>
        )}

        {/* Quick sub-tabs */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-md bg-bg2 p-0.5">
            <button
              type="button"
              onClick={() => setTab("brief")}
              className={cn(
                "rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                tab === "brief" ? "bg-white text-ink shadow-[0_1px_1px_rgba(17,19,24,0.06)]" : "text-inkfaint hover:text-ink",
              )}
            >
              Brief
            </button>
            <button
              type="button"
              onClick={() => setTab("script")}
              className={cn(
                "rounded px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                tab === "script" ? "bg-white text-ink shadow-[0_1px_1px_rgba(17,19,24,0.06)]" : "text-inkfaint hover:text-ink",
              )}
            >
              Call script
            </button>
          </div>
          {prospect.followUpAt && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--heat-line)] bg-[var(--heat-soft)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--heat)]">
              <CalendarClock className="size-3" />
              {new Date(prospect.followUpAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Brief / Script content */}
      <div className="md-inspector-scroll space-y-4">
        {!hasBrief && (
          <div className="rounded-lg border border-dashed border-line2 bg-bgbg p-3.5">
            <p className="text-[12.5px] font-medium text-ink">
              {prospect.briefPending || researching ? "AI research in progress…" : "No research brief yet"}
            </p>
            <p className="mt-0.5 text-[11.5px] text-inkmuted">
              {prospect.briefPending || researching
                ? "Gathering public signals, role context, and a call script."
                : "Generate an evidence-backed brief before calling this lead."}
            </p>
            {canEdit && !prospect.briefPending && (
              <Button
                size="sm"
                className="mt-2.5 h-7 px-2.5 text-xs"
                disabled={researching}
                onClick={() => void runResearch()}
              >
                {researching ? <Spinner className="size-3" /> : <Sparkles className="size-3" />}
                {researching ? "Researching…" : "Run AI research"}
              </Button>
            )}
          </div>
        )}

        {tab === "brief" ? (
          <>
            {signal && (
              <section>
                <p className="mono-label">Recent signal</p>
                <div className="mt-1.5 rounded-lg border border-line bg-bgbg p-3">
                  <p className="text-[12.5px] font-medium leading-snug text-ink">{signal.headline}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-inkfaint">
                    <span className="capitalize">{signal.kind}</span>
                    {formatDay(signal.date) && <span>· {formatDay(signal.date)}</span>}
                    {signalUrl && (
                      <a href={signalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-gold hover:underline">
                        {hostOf(signalUrl)} <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}

            {whyNow && (
              <section>
                <p className="mono-label">Why now</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-inkmuted">{whyNow}</p>
              </section>
            )}

            {whyFit && (
              <section>
                <p className="mono-label">Why this prospect</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-inkmuted">{whyFit}</p>
              </section>
            )}

            {emailDraft?.body && (
              <section>
                <div className="flex items-center justify-between">
                  <p className="mono-label">Email draft</p>
                  <CopyChip
                    value={emailDraft.subject ? `Subject: ${emailDraft.subject}\n\n${emailDraft.body}` : emailDraft.body}
                    icon={<Copy className="size-3" />}
                    label="Copy email"
                  />
                </div>
                <div className="mt-1.5 rounded-lg border border-line bg-bgbg p-3 text-[12px] leading-relaxed text-inkmuted">
                  {emailDraft.subject && <p className="mb-1.5 font-semibold text-ink">{emailDraft.subject}</p>}
                  <p className="line-clamp-5 whitespace-pre-line">{emailDraft.body}</p>
                </div>
              </section>
            )}

            {!signal && !whyNow && !whyFit && !emailDraft?.body && hasBrief && (
              <section>
                <p className="mono-label">Quick summary</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-inkmuted">
                  Brief ready. Switch to <button type="button" onClick={() => setTab("script")} className="text-gold hover:underline">Call script</button> or open the full view for complete research notes and sources.
                </p>
              </section>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(scriptToText(script, prospect.name, prospect.title, prospect.company));
                    setScriptCopied(true);
                    window.setTimeout(() => setScriptCopied(false), 1500);
                  } catch {
                    /* clipboard unavailable */
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-bgbg px-2 py-1 text-[11px] font-medium text-inkmuted hover:border-line2 hover:bg-white hover:text-ink"
              >
                {scriptCopied ? <Check className="size-3 text-[var(--pos)]" /> : <Copy className="size-3" />}
                {scriptCopied ? "Copied script" : "Copy full script"}
              </button>
            </div>
            <ScriptBlock label="Opener" text={script.opener} />
            <ScriptBlock label="Reason for calling" text={script.reason} />
            <div>
              <p className="mono-label">Questions</p>
              <ul className="mt-1.5 space-y-1.5 text-[12.5px] leading-snug text-inkmuted">
                {script.questions.map((q) => (
                  <li key={q} className="flex gap-2"><span className="text-inkghost">–</span><span>{q}</span></li>
                ))}
              </ul>
            </div>
            <ScriptBlock label='If "send me an email"' text={script.emailReply} />
          </div>
        )}
      </div>

      {/* One-click outcome logging footer */}
      {canEdit && (
        <div className="flex-none border-t border-line bg-[#f9fafb] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="mono-label">Log outcome</p>
            {statusMsg && <span className="truncate text-[11px] text-[var(--pos)]">{statusMsg}</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(["connected", "no_answer", "voicemail"] as const).map((result) => (
              <button
                key={result}
                type="button"
                disabled={saving}
                data-selected={prospect.lastCallResult === result ? "true" : undefined}
                onClick={() =>
                  void applyPatch(
                    { callResult: result, status: result === "connected" ? "contacted" : prospect.status },
                    `Logged: ${CALL_RESULT_LABELS[result]}.`,
                    result !== "connected",
                  )
                }
                className="md-outcome-btn"
              >
                {CALL_RESULT_LABELS[result]}
              </button>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void applyPatch(
                  { callResult: "follow_up", followUpAt: scheduleDays(3) },
                  "Scheduled follow-up in 3 days.",
                  true,
                )
              }
              className="md-outcome-btn"
            >
              +3d follow-up
            </button>
            <button
              type="button"
              disabled={saving}
              data-tone="pos"
              data-selected={prospect.outcome === "meeting_booked" ? "true" : undefined}
              onClick={() =>
                void applyPatch(
                  { outcome: "meeting_booked", status: "meeting" },
                  "Meeting booked!",
                )
              }
              className="md-outcome-btn"
            >
              Meeting booked
            </button>
            <button
              type="button"
              disabled={saving}
              data-tone="neg"
              data-selected={prospect.outcome === "not_a_fit" ? "true" : undefined}
              onClick={() =>
                void applyPatch(
                  { outcome: "not_a_fit" },
                  "Removed from queue.",
                  true,
                )
              }
              className="md-outcome-btn"
            >
              Not a fit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ScriptBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mono-label">{label}</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-inkmuted">{text}</p>
    </div>
  );
}
