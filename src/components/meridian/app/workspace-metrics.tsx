import { Building2, CheckCircle2, Flame, Target } from "lucide-react";
import { StatCard } from "./ui-bits";

export function WorkspaceMetrics({ stats, campaignLimit }: {
  stats?: { campaigns: number; prospects: number; researched: number; hot: number } | null;
  campaignLimit?: number;
}) {
  return (
    <div className="workspace-stagger mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Campaigns" value={stats?.campaigns ?? "—"} sub={campaignLimit === undefined ? undefined : `of ${campaignLimit >= 999 ? "unlimited" : campaignLimit} allowed`} icon={<Target className="h-3.5 w-3.5 text-inkfaint" />} />
        <StatCard label="Prospects" value={stats?.prospects ?? "—"} sub="across all campaigns" icon={<Building2 className="h-3.5 w-3.5 text-inkfaint" />} />
        <StatCard label="Researched" value={stats?.researched ?? "—"} sub="AI briefs generated" icon={<CheckCircle2 className="h-3.5 w-3.5 text-inkfaint" />} />
        <StatCard label="Hot leads" value={stats?.hot ?? "—"} accent sub="call these first" icon={<Flame className="h-3.5 w-3.5 text-[var(--heat)]" />} />
      </div>
  );
}
