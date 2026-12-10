import { MeridianOrbit } from "@/components/meridian/route-loading";

type Progress = { done: number; total: number; failed: number };

export function ResearchProgress({ name, progress, stopping = false }: {
  name?: string;
  progress?: Progress;
  stopping?: boolean;
}) {
  const completed = progress ? progress.done + progress.failed : 0;
  return (
    <div className="workspace-enter flex items-center gap-3 rounded-xl border border-goldline bg-goldsoft p-3 text-ink">
      <MeridianOrbit compact />
      <div className="min-w-0 flex-1">
        <div role="status" className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
          <span className="font-medium">{name ? `Researching ${name}` : stopping ? "Stopping after this batch" : "Researching prospects"}</span>
          <span className="text-xs text-inkmuted">
            {progress ? `${completed} of ${progress.total} processed · ${progress.done} saved${progress.failed ? ` · ${progress.failed} incomplete` : ""}` : "0 of 1 complete"}
          </span>
        </div>
        <progress
          className="mt-2 block h-1.5 w-full accent-[var(--gold)]"
          aria-label={name ? `Research progress for ${name}` : "Batch research progress"}
          max={progress?.total || 1}
          value={progress ? completed : undefined}
        />
      </div>
    </div>
  );
}
