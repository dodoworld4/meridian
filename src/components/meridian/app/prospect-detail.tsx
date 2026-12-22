"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Clock3,
  Mail,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import type { ProspectDto, ProspectPatch } from "@/lib/client-api";
import { fitTier, hostOf, safePublicUrl, timeAgo } from "@/lib/prospect-view";
import { StatusBadge, initialsOf } from "@/components/meridian/app/ui-bits";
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
  onClose?: () => void;
};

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
  onClose,
}: Props) {
  const [tab, setTab] = useState<DetailTab>("brief");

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
        <h2 className="mt-4 font-serif text-[24px] leading-tight text-ink">Pick a prospect to open the brief</h2>
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-inkmuted">
          Choose someone on the left, or press <span className="desk-kbd">↑</span> <span className="desk-kbd">↓</span> to
          move through the list.
        </p>
      </div>
    );
  }

  const role = [prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable";
  const profile = safePublicUrl(prospect.linkedinUrl);
  const website = safePublicUrl(prospect.website);
  const lockedStatus = prospect.status === "researching";
  const hasBrief = Boolean(prospect.briefJson);
  const actionDisabled = !canEdit || saving || researching || lockedStatus;
  const fit = fitTier(prospect.score);
  const scored = fit.letter !== "—";
  const scorePct = Math.min(100, Math.max(0, prospect.score));

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex-none bg-panel px-5 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-11 flex-none place-items-center rounded-full border border-goldline bg-goldsoft text-[13px] font-semibold text-gold2"
            >
              {initialsOf(prospect.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words font-serif text-[28px] font-normal leading-none tracking-[-0.01em] text-ink">
                  {prospect.name}
                </h2>
                <StatusBadge status={prospect.status} />
              </div>
              <p className="mt-1.5 break-words text-[13px] text-inkmuted">{role}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-inkfaint">
                {prospect.email && (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
                    <span className="truncate">{prospect.email}</span>
                  </span>
                )}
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
            <div
              className="min-w-[132px] rounded-xl border border-line bg-bg2/50 px-3 py-2"
              title={scored ? `Fit tier ${fit.letter}, score ${prospect.score} of 100` : "Not researched yet"}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="mono-label">Fit</span>
                <span className="font-mono text-[11px] font-semibold text-ink">
                  {scored ? `${fit.letter} · ${prospect.score}` : "—"}
                </span>
              </div>
              <div className="fit-track mt-2">
                <div className="fit-fill" data-tier={fit.letter === "C" ? "cold" : undefined} style={{ width: `${scored ? Math.max(scorePct, 4) : 0}%` }} />
              </div>
            </div>
            <button
              type="button"
              className="desk-btn"
              disabled={actionDisabled}
              aria-pressed={Boolean(prospect.watchedAt)}
              title={prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
              onClick={onWatch}
            >
              {prospect.watchedAt ? <BookmarkCheck className="size-3.5" aria-hidden="true" /> : <Bookmark className="size-3.5" aria-hidden="true" />}
              <span className="hidden xl:inline">{prospect.watchedAt ? "Watching" : "Watch"}</span>
              <span className="sr-only xl:hidden">{prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}</span>
            </button>
            <button
              type="button"
              className="desk-btn"
              disabled={actionDisabled}
              title="Research and refreshes use 1 brief each"
              onClick={onResearch}
            >
              <RefreshCw className={cn("size-3.5", researching && "animate-spin")} aria-hidden="true" />
              <span className="hidden xl:inline">{researching ? "Researching…" : hasBrief ? "Refresh" : "Research"}</span>
              <span className="sr-only xl:hidden">{researching ? "Researching" : hasBrief ? "Refresh brief" : "Research"}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close prospect"
                className="grid size-8 place-items-center rounded-full text-inkfaint transition-colors hover:bg-bg2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Prospect sections"
        className="flex flex-none gap-4 overflow-x-auto border-b border-line bg-panel px-5 sm:gap-5 sm:px-6"
      >
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={cn(
                "-mb-px shrink-0 border-b-2 pb-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                active ? "border-gold text-ink" : "border-transparent text-inkmuted hover:text-ink",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="flex-none border-b border-line bg-panel px-5 py-2.5 text-sm text-destructive sm:px-6">
          {error}
        </p>
      )}

      <div className="desk-scroll min-h-0 flex-1 overflow-y-auto bg-panel">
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
