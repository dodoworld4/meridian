"use client";

import { useState } from "react";
import { ArrowUpRight, Bookmark, BookmarkCheck, Clock3, Mail, RefreshCw, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { ProspectDto, ProspectPatch } from "@/lib/client-api";
import { hostOf, safePublicUrl, timeAgo } from "@/lib/prospect-view";
import { StatusBadge, initialsOf } from "@/components/meridian/app/ui-bits";
import ProspectBriefPane from "@/components/meridian/app/prospect-brief-pane";
import ProspectActionsPane, { type ActionsTab } from "@/components/meridian/app/prospect-actions-pane";
import { cn } from "@/lib/utils";

interface Props {
  prospect: ProspectDto | null;
  onClose: () => void;
  researching: boolean;
  trackingDisabled: boolean;
  onUpdate: (patch: ProspectPatch) => Promise<void>;
  onWatch: (watched: boolean) => void;
  onResearch: () => void;
  onOutreachChanged: () => void;
  onPhoneImported?: (phone: string) => void;
}

type SheetTab = "brief" | ActionsTab;

const TABS: { key: SheetTab; label: string }[] = [
  { key: "brief", label: "Brief" },
  { key: "outreach", label: "Outreach" },
  { key: "pipeline", label: "Pipeline" },
];

/**
 * The brief, opened in place over whatever list the user is working.
 * Sized like a dossier page (600px) so the underlying list stays visible,
 * with the three working sections as tabs instead of one long sheet.
 */
export default function ProspectDrawer({
  prospect,
  onClose,
  researching,
  trackingDisabled,
  onUpdate,
  onWatch,
  onResearch,
  onOutreachChanged,
}: Props) {
  const [tabState, setTabState] = useState<{ id: string; tab: SheetTab }>({
    id: prospect?.id ?? "",
    tab: "brief",
  });
  const tab = tabState.id === prospect?.id ? tabState.tab : "brief";
  const setTab = (next: SheetTab) => setTabState({ id: prospect?.id ?? "", tab: next });

  const profile = prospect ? safePublicUrl(prospect.linkedinUrl) : null;
  const website = prospect ? safePublicUrl(prospect.website) : null;

  return (
    <Sheet open={Boolean(prospect)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="meridian-app desk-sheet flex w-full flex-col gap-0 overflow-hidden border-0 bg-bgbg p-0 sm:max-w-[600px] xl:max-w-[640px] [&>button]:hidden"
      >
        {prospect && (
          <>
            <header className="flex-none border-b border-line bg-panel px-5 pt-4 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-10 flex-none place-items-center rounded-full border border-goldline bg-goldsoft text-[12px] font-semibold text-gold2"
                  >
                    {initialsOf(prospect.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="desk-eyebrow">Brief sheet</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <SheetTitle className="break-words font-serif text-[27px] font-normal leading-none tracking-[-0.01em] text-ink">
                        {prospect.name}
                      </SheetTitle>
                      <StatusBadge status={prospect.status} />
                    </div>
                    <SheetDescription className="mt-1.5 break-words text-[13px] text-inkmuted">
                      {[prospect.title, prospect.company].filter(Boolean).join(" · ") || "Role and company unavailable"}
                    </SheetDescription>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close brief"
                  className="grid size-8 flex-none place-items-center rounded-full text-inkfaint transition-colors hover:bg-bg2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-inkfaint">
                <span className="inline-flex items-center gap-2">
                  <span
                    title={prospect.score > 0 ? `Fit score ${prospect.score} of 100` : "Not researched yet"}
                    className="grid h-7 min-w-9 place-items-center rounded-full border border-goldline bg-goldsoft px-2 font-mono text-[11px] font-semibold text-gold2"
                  >
                    {prospect.score > 0 ? prospect.score : "—"}
                  </span>
                  <span className="text-[11px]">Fit score</span>
                </span>
                {prospect.email && (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
                    <span className="truncate">{prospect.email}</span>
                  </span>
                )}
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
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-3" aria-hidden="true" /> Updated {timeAgo(prospect.updatedAt)}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <div role="tablist" aria-label="Brief sections" className="flex gap-5">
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
                          "-mb-px border-b-2 pb-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                          active ? "border-gold text-ink" : "border-transparent text-inkmuted hover:text-ink",
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 pb-2">
                  <button
                    type="button"
                    onClick={() => onWatch(!prospect.watchedAt)}
                    disabled={trackingDisabled}
                    aria-pressed={Boolean(prospect.watchedAt)}
                    title={prospect.watchedAt ? "Remove from watchlist" : "Add to watchlist"}
                    className="desk-btn h-7 px-2.5 text-[12px] disabled:opacity-50"
                  >
                    {prospect.watchedAt ? <BookmarkCheck className="size-3.5" aria-hidden="true" /> : <Bookmark className="size-3.5" aria-hidden="true" />}
                    <span className="hidden sm:inline">{prospect.watchedAt ? "Watching" : "Watch"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResearch}
                    disabled={trackingDisabled || researching}
                    title="Research and refreshes use 1 brief each"
                    className="desk-btn h-7 px-2.5 text-[12px] disabled:opacity-50"
                  >
                    <RefreshCw className={cn("size-3.5", researching && "animate-spin")} aria-hidden="true" />
                    <span className="hidden sm:inline">{researching ? "Researching…" : "Refresh"}</span>
                  </button>
                </div>
              </div>
            </header>

            <div className="desk-scroll min-h-0 flex-1 overflow-y-auto">
              {tab === "brief" ? (
                <ProspectBriefPane
                  prospect={prospect}
                  loading={false}
                  researching={researching}
                  canEdit={!trackingDisabled}
                  onResearch={onResearch}
                />
              ) : (
                <ProspectActionsPane
                  prospect={prospect}
                  tab={tab}
                  researching={researching}
                  saving={false}
                  canEdit={!trackingDisabled}
                  onUpdate={async (patch) => {
                    await onUpdate(patch);
                    onOutreachChanged();
                  }}
                  onResearch={onResearch}
                />
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
