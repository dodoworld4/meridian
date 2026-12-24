"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Clock3,
  ListChecks,
  Mail,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProspectDto, ProspectPatch } from "@/lib/client-api";
import { fitTier, hostOf, safePublicUrl, timeAgo } from "@/lib/prospect-view";
import { PublicEmailChip, StatusBadge, initialsOf, publicEmailSource } from "@/components/meridian/app/ui-bits";
import ProspectBriefPane from "@/components/meridian/app/prospect-brief-pane";
import ProspectActionsPane, { type ActionsTab } from "@/components/meridian/app/prospect-actions-pane";
import { cn } from "@/lib/utils";

type DetailTab = "brief" | ActionsTab;

const TABS: { key: DetailTab; label: string }[] = [
  { key: "brief", label: "Brief" },
  { key: "outreach", label: "Outreach" },
  { key: "pipeline", label: "Pipeline" },
];

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  saving: boolean;
  canEdit: boolean;
  error: string;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onResearch: () => void;
  onWatch: () => void;
};

function FitPill({ score }: { score: number }) {
  const fit = fitTier(score);
  const scored = fit.letter !== "—";
  return (
    <span
      title={scored ? `Fit tier ${fit.letter}, score ${score} of 100` : "Not researched yet"}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] font-semibold",
        scored ? "border-goldline bg-goldsoft text-gold2" : "border-line bg-bg2 text-inkfaint",
      )}
    >
      {scored ? `Fit ${fit.letter}` : "Not scored"}
      {scored && (
        <>
          <span aria-hidden="true" className="opacity-50">·</span>
          {score}
        </>
      )}
    </span>
  );
}

export default function ProspectDetail({
  prospect,
  loading,
  researching,
  saving,
  canEdit,
  error,
  onUpdate,
  onResearch,
  onWatch,
}: Props) {
  /* Today's "Draft intro" deep link (#/app/prospects?open=…&draft=1) lands
     straight on the Outreach tab so the why-now row leads to writing. */
  const [tab, setTab] = useState<DetailTab>(() =>
    typeof window !== "undefined" && window.location.hash.includes("draft=1") ? "outreach" : "brief",
  );

  if (loading && !prospect) {
    return (
      <div className="flex min-h-full flex-col px-5 py-5 sm:px-6">
        <p role="status" className="text-sm text-inkmuted">Opening brief…</p>
        <div className="workspace-scan mt-3" aria-hidden="true" />
      </div>
    );
  }

  if (!prospect) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-6 py-14 text-center">
        <span className="grid size-11 place-items-center rounded-full border border-line bg-bg2 text-inkfaint" aria-hidden="true">
          <Users className="size-4" />
        </span>
        <h2 className="mt-4 text-base font-semibold tracking-tight text-ink">Pick a prospect to open the workbench</h2>
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-inkmuted">
          Choose someone on the left, or press <kbd className="rounded border border-line bg-bg2 px-1 font-mono text-[10px]">↑</kbd>{" "}
          <kbd className="rounded border border-line bg-bg2 px-1 font-mono text-[10px]">↓</kbd> to move through the list.
        </p>
        <ul className="mt-6 grid w-full max-w-md gap-2 text-left text-xs text-inkmuted">
          <li className="flex items-start gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
            <span><span className="font-semibold text-ink">Brief</span> — why them, why now, with sources and gaps.</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5">
            <Mail className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
            <span><span className="font-semibold text-ink">Outreach</span> — copy the suggested email or edit the draft.</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5">
            <ListChecks className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden="true" />
            <span><span className="font-semibold text-ink">Pipeline</span> — stage, outcome and contact details.</span>
          </li>
        </ul>
      </div>
    );
  }

  const role = [prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable";
  const profile = safePublicUrl(prospect.linkedinUrl);
  const website = safePublicUrl(prospect.website);
  const emailSource = publicEmailSource(prospect.notes);
  const lockedStatus = prospect.status === "researching";
  const hasBrief = Boolean(prospect.briefJson);
  const actionDisabled = !canEdit || saving || researching || lockedStatus;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col text-ink">
      <header className="flex-none border-b border-line bg-panel px-5 pt-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 flex-none place-items-center rounded-full border border-goldline bg-goldsoft text-[13px] font-semibold text-gold2"
            >
              {initialsOf(prospect.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words text-[21px] font-semibold leading-tight tracking-tight text-ink">{prospect.name}</h2>
                <StatusBadge status={prospect.status} />
              </div>
              <p className="mt-0.5 break-words text-sm text-inkmuted">{role}</p>
              {prospect.email && (
                <p className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-inkmuted">
                  <Mail className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
                  <span className="break-all">{prospect.email}</span>
                  {emailSource && <PublicEmailChip sourceHost={emailSource} />}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-inkfaint">
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="size-3" aria-hidden="true" /> Updated {timeAgo(prospect.updatedAt)}
                </span>
                {profile && (
                  <a
                    href={profile}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 rounded transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    LinkedIn <ArrowUpRight className="size-3" aria-hidden="true" />
                  </a>
                )}
                {website && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 rounded transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {hostOf(website) || "Company site"} <ArrowUpRight className="size-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FitPill score={prospect.score} />
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={actionDisabled}
              aria-pressed={Boolean(prospect.watchedAt)}
              title={prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
              onClick={onWatch}
            >
              {prospect.watchedAt ? <BookmarkCheck className="size-3.5" aria-hidden="true" /> : <Bookmark className="size-3.5" aria-hidden="true" />}
              <span className="hidden sm:inline">{prospect.watchedAt ? "Watching" : "Watch"}</span>
              <span className="sr-only sm:hidden">{prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={actionDisabled}
              title="Research and refreshes use 1 brief each"
              onClick={onResearch}
            >
              <RefreshCw className={cn("size-3.5", researching && "animate-spin")} aria-hidden="true" />
              <span className="hidden sm:inline">{researching ? "Researching…" : hasBrief ? "Refresh brief" : "Research"}</span>
              <span className="sr-only sm:hidden">{researching ? "Researching" : hasBrief ? "Refresh brief" : "Research"}</span>
            </Button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Prospect sections"
          className="mt-4 grid grid-cols-3 gap-1 sm:flex"
        >
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(item.key)}
                className={cn(
                  "relative min-h-11 rounded-t-md px-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4",
                  active ? "text-ink" : "text-inkmuted hover:text-ink",
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-2 bottom-0 h-0.5 rounded-full transition-colors",
                    active ? "bg-gold" : "bg-transparent",
                  )}
                />
              </button>
            );
          })}
        </div>
      </header>

      {error && (
        <p role="alert" className="flex-none border-b border-line bg-panel px-5 py-2.5 text-sm text-destructive sm:px-6">
          {error}
        </p>
      )}

      <div className="desk-scroll desk-record-body min-h-0 min-w-0 flex-1 lg:overflow-y-auto">
        {tab === "brief" && canEdit && (
          <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3 sm:px-6">
            <Button className="min-h-11 bg-gold2 text-white hover:bg-gold2/90" onClick={() => setTab("outreach")}>
              <Mail className="size-4" aria-hidden="true" /> Draft email
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setTab("pipeline")}>
              <ListChecks className="size-4" aria-hidden="true" /> Log outcome
            </Button>
          </div>
        )}
        {tab === "brief" ? (
          <ProspectBriefPane
            prospect={prospect}
            loading={loading}
            researching={researching}
            canEdit={canEdit}
            onResearch={onResearch}
          />
        ) : (
          <ProspectActionsPane
            prospect={prospect}
            tab={tab}
            researching={researching}
            saving={saving}
            canEdit={canEdit}
            onUpdate={onUpdate}
            onResearch={onResearch}
          />
        )}
      </div>
    </div>
  );
}
