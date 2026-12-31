"use client";

import { useEffect } from "react";
import ClassicResearchBrief, {readClassicBrief} from "./classic-research-brief";
import { FileText, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, type ProspectDto } from "@/lib/client-api";
import { ResearchProgress } from "@/components/meridian/app/research-progress";

type Props = {
  prospect: ProspectDto | null;
  loading: boolean;
  researching: boolean;
  canEdit: boolean;
  onResearch: () => void;
};

export default function ProspectBriefPane({ prospect, loading, researching, canEdit, onResearch }: Props) {
  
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

  const brief = readClassicBrief(prospect.callPreview ? {...prospect,briefJson:prospect.callPreview} : prospect);
  const hasBrief = Boolean(brief);

  return (
    <div key={prospect.id} className="workspace-enter min-w-0 px-4 py-4 sm:px-5">
      {researching && !prospect.callPreview && (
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
        <ClassicResearchBrief prospect={prospect} brief={brief!}/>
      )}
    </div>
  );
}
