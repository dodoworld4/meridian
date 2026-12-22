"use client";

import JobItems from "./job-items";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Radar, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, ScoreChip, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type SignalsDto, type SignalDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const TYPE_LABELS: Record<string, string> = {
  hiring: "Hiring",
  funding: "Funding",
  expansion: "Expansion",
  tech: "Tech",
  leadership: "Leadership",
  risk: "Risk",
  launch: "Launch",
  acquisition: "Acquisition",
  "public update": "Public update",
};

const TYPE_ORDER = Object.keys(TYPE_LABELS);

const SEVERITY_DOT: Record<string, string> = {
  high: "bg-[color:var(--amber)]",
  medium: "bg-inkmuted",
  low: "bg-inkfaint",
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function TypeBadge({ type }: { type: string }) {
  return (
    <Badge variant="outline" className="border-line bg-transparent font-mono text-[9px] uppercase tracking-wider text-inkfaint">
      {TYPE_LABELS[type] || type}
    </Badge>
  );
}

function SignalCard({ signal }: { signal: SignalDto }) {
  return (
    <article className="glass rounded-xl p-4 transition-colors hover:border-line2">
      <div className="flex items-start gap-3">
        <span
          className={cn("mt-1.5 h-2 w-2 flex-none rounded-full", SEVERITY_DOT[signal.severity] || SEVERITY_DOT.medium)}
          title={`${signal.severity} severity`}
          aria-label={`${signal.severity} severity`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={signal.type} />
            {signal.severity === "high" && (
              <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[9px] uppercase tracking-wider text-gold">
                High
              </Badge>
            )}
          </div>
          <h3 className="mt-1.5 font-semibold text-sm leading-snug tracking-tight">{signal.headline}</h3>
          <p className="mt-1 text-xs leading-relaxed text-inkmuted">{signal.detail}</p>
          {signal.sourceUrl && <a className="text-xs text-gold underline" href={signal.sourceUrl} target="_blank" rel="noopener noreferrer">View source</a>}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-inkfaint">
            <span className="font-medium text-inkmuted">{signal.prospect.name}</span>
            {signal.prospect.company && <span>{signal.prospect.company}</span>}
            <ScoreChip score={signal.prospect.score} className="h-5 min-w-[30px] text-[10px]" />
            <span className="font-mono text-[10px] uppercase tracking-wider">{timeAgo(signal.detectedAt)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function SignalsPanel({ campaignId, canRefresh }: { campaignId: string; canRefresh: boolean }) {
  const { toast } = useToast();
  const [data, setData] = useState<SignalsDto | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    return api.getSignals(campaignId).then((res) => {
      setData(res);
    }).catch((err) => {
      setData({ signals: [], lastRefreshAt: null, counts: {}, watched: 0 });
      toast({
        title: "Could not load signals",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    });
  }, [campaignId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const checking = data?.job?.status === "queued" || data?.job?.status === "running";
  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => void load(), 4000);
    return () => clearTimeout(timer);
  }, [checking, data, load]);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await api.refreshSignals(campaignId);
      setData(res);
      toast({ title: "Checking public sources in the background" });
    } catch (err) {
      toast({
        title: "Signal refresh failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setRefreshing(false);
    }
  }

  if (data === null) {
    return (
      <div className="mt-6 flex items-center justify-center py-20">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const chipTypes = TYPE_ORDER.filter((t) => (data.counts[t] || 0) > 0);

  return (
    <div className="mt-6">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mono-label">SIGNAL FEED</p>
          <p className="mt-1 text-xs text-inkmuted">Meridian checks watched and researched leads daily for public updates from the last 30 days. Refresh to check now.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {canRefresh && <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-line2 bg-transparent text-inkmuted hover:border-goldline hover:bg-goldsoft hover:text-gold"
            disabled={refreshing || checking}
            onClick={() => void refresh()}
          >
            {refreshing || checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {checking ? "Checking sources…" : "Refresh signals"}
          </Button>}
          {data.lastRefreshAt && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">Updated {timeAgo(data.lastRefreshAt)}</span>
          )}
        </div>
      </div>

      {/* Counts chip row */}
      {data.job && <p className="mt-3 text-sm text-inkmuted" role="status">
        {data.job.cursor} of {data.job.total} checked · {data.job.saved} new signals. {data.job.warning}
      </p>}
      {data.job && canRefresh && <JobItems campaignId={campaignId} job={data.job} onRetry={job => setData({ ...data, job })} />}
      {(chipTypes.length > 0 || data.watched > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {chipTypes.map((t) => (
            <Badge
              key={t}
              variant="outline"
              className="border-line2 bg-ink/5 font-mono text-[10px] uppercase tracking-wider text-inkmuted"
            >
              {TYPE_LABELS[t]}
              <span className="ml-1 tabular-nums text-gold">{data.counts[t]}</span>
            </Badge>
          ))}
          {data.watched > 0 && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">
              watchlist {data.watched} account{data.watched === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {/* Signal cards */}
      <div className="mt-4">
        {data.signals.length === 0 ? (
          <EmptyState
            icon={<Radar className="h-5 w-5" />}
            title="No signals yet"
            description="Watch or research a prospect to start monitoring. Only dated updates with public sources appear here."
          />
        ) : (
          <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {data.signals.map((signal) => (
              <SignalCard key={signal.id} signal={signal} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
