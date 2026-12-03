"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, Loader2, MoreHorizontal, PhoneCall, Archive, RotateCcw, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, parseTimeSinks, type WaitlistLeadDto, type WaitlistInboxDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  new: { label: "New", cls: "border-goldline bg-goldsoft text-gold" },
  contacted: { label: "Contacted", cls: "border-line2 bg-ink/5 text-ink" },
  archived: { label: "Archived", cls: "border-line bg-ink/5 text-inkfaint" },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS_PILL[status] || STATUS_PILL.new;
  return (
    <Badge variant="outline" className={cn("flex-none font-mono text-[10px] uppercase tracking-wider", s.cls)}>
      {s.label}
    </Badge>
  );
}

export default function WaitlistView() {
  const { toast } = useToast();
  const [inbox, setInbox] = useState<WaitlistInboxDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.getWaitlist();
      setInbox(res);
    } catch {
      setInbox({ leads: [], counts: { total: 0, new: 0, contacted: 0, archived: 0 } });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function setStatus(lead: WaitlistLeadDto, status: "new" | "contacted" | "archived") {
    setBusyId(lead.id);
    try {
      await api.patchWaitlist(lead.id, status);
      await load();
      toast({
        title: status === "contacted" ? "Marked contacted" : status === "archived" ? "Archived" : "Restored to new",
        description: `${lead.firstName} ${lead.lastName} · ${lead.company}`,
      });
    } catch (err) {
      toast({ title: "Could not update lead", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  }

  if (inbox === null) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }

  const leads = inbox.leads;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
      <p className="mono-label">GROWTH</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Waitlist</h1>
      <p className="mt-1.5 text-sm text-inkmuted">Applications from the public landing page — triage them here.</p>

      {/* Header stats */}
      <div className="mt-7 grid grid-cols-3 gap-3 sm:max-w-md">
        <div className="glass rounded-xl p-4">
          <p className="mono-label text-[9px]">TOTAL</p>
          <p className="mt-1.5 font-mono text-xl font-medium tabular-nums">{inbox.counts.total}</p>
        </div>
        <div className="glass rounded-xl p-4">
          <p className="mono-label text-[9px]">NEW</p>
          <p className="mt-1.5 font-mono text-xl font-medium tabular-nums text-gold">{inbox.counts.new}</p>
        </div>
        <div className="glass rounded-xl p-4">
          <p className="mono-label text-[9px]">CONTACTED</p>
          <p className="mt-1.5 font-mono text-xl font-medium tabular-nums">{inbox.counts.contacted}</p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {leads.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No waitlist applications yet"
            description="The public waitlist form on the marketing site lands here. Submissions are validated, honeypot-protected and rate-limited automatically."
          />
        ) : (
          leads.map((lead) => (
            <div key={lead.id} className={cn("glass rounded-xl p-4 transition-colors hover:border-line2 sm:p-5")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold tracking-tight">
                      {lead.firstName} {lead.lastName}
                    </p>
                    <StatusPill status={lead.status} />
                  </div>
                  <p className="mt-1 text-sm text-inkmuted">
                    {lead.email} · {lead.jobTitle}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-inkfaint">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> {lead.company}
                    </span>
                    <a href={lead.website} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-ink hover:underline">
                      {lead.website.replace(/^https?:\/\//, "")}
                    </a>
                    {lead.salesTeamSize && <span>{lead.salesTeamSize} on sales</span>}
                    <span>{new Date(lead.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  </div>
                  {parseTimeSinks(lead.timeSinks).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {parseTimeSinks(lead.timeSinks).map((sink) => (
                        <Badge key={sink} variant="outline" className="border-line font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                          {sink}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {lead.notes && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-inkmuted">&ldquo;{lead.notes}&rdquo;</p>}
                </div>
                <div className="flex flex-none items-center gap-1.5">
                  {lead.status === "new" && (
                    <Button size="sm" variant="outline" className="h-8 border-goldline text-gold hover:bg-goldsoft" disabled={busyId === lead.id} onClick={() => void setStatus(lead, "contacted")}>
                      {busyId === lead.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PhoneCall className="h-3.5 w-3.5" />} Mark contacted
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-inkfaint" aria-label={`More actions for ${lead.firstName} ${lead.lastName}`}>
                        {busyId === lead.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="border-line bg-popover">
                      {lead.status !== "contacted" && (
                        <DropdownMenuItem onClick={() => void setStatus(lead, "contacted")} className="gap-2 text-inkmuted focus:text-ink">
                          <PhoneCall className="h-3.5 w-3.5" /> Mark contacted
                        </DropdownMenuItem>
                      )}
                      {lead.status !== "archived" ? (
                        <DropdownMenuItem onClick={() => void setStatus(lead, "archived")} className="gap-2 text-inkmuted focus:text-ink">
                          <Archive className="h-3.5 w-3.5" /> Archive
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => void setStatus(lead, "new")} className="gap-2 text-inkmuted focus:text-ink">
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
