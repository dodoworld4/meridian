"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, CalendarCheck, Clock3, MessageSquare, Loader2, Send, Inbox, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type OutreachDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const INTENT_TAG: Record<string, { label: string; cls: string }> = {
  high_intent: { label: "HIGH INTENT", cls: "border-goldline bg-goldsoft text-gold" },
  info: { label: "INFO", cls: "border-[color:var(--amber)]/40 bg-[color:var(--amber)]/10 text-[color:var(--amber)]" },
  not_now: { label: "NOT NOW", cls: "border-line2 bg-ink/5 text-inkmuted" },
  ooo: { label: "OOO", cls: "border-line2 bg-ink/5 text-inkmuted" },
  negative: { label: "DECLINED", cls: "border-destructive/40 bg-destructive/10 text-destructive" },
};

function IntentTag({ intent }: { intent: string | null }) {
  const tag = INTENT_TAG[intent || ""] || { label: "RECEIVED", cls: "border-line2 bg-ink/5 text-inkmuted" };
  return (
    <Badge variant="outline" className={cn("flex-none font-mono text-[9px] uppercase tracking-widest", tag.cls)}>
      {tag.label}
    </Badge>
  );
}

export default function RepliesTab({ campaignId, onChanged }: { campaignId: string; onChanged?: () => void }) {
  const { toast } = useToast();
  const [outreach, setOutreach] = useState<OutreachDto[] | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [busyRow, setBusyRow] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listOutreach(campaignId);
      setOutreach(res.outreach);
    } catch {
      setOutreach([]);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const replies = useMemo(() => (outreach || []).filter((o) => Boolean(o.replyText)), [outreach]);
  const sentCount = useMemo(() => (outreach || []).filter((o) => o.status === "sent").length, [outreach]);

  async function simulate() {
    setSeeding(true);
    try {
      const res = await api.seedReplies(campaignId);
      await load();
      onChanged?.();
      toast({ title: `${res.created} repl${res.created === 1 ? "y" : "ies"} received`, description: "AI classified each reply — high-intent ones are ready for a slot offer." });
    } catch (err) {
      toast({ title: "Simulation failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSeeding(false);
    }
  }

  async function act(row: OutreachDto, action: "offer_slots" | "book_meeting" | "nurture") {
    setBusyRow(row.id);
    try {
      const res = await api.outreachReplyAction(row.id, action);
      await load();
      onChanged?.();
      if (action === "offer_slots") {
        toast({ title: "Follow-up drafted", description: `Step ${res.followUp?.sequenceStep ?? 2} proposes two time slots — approve it in the Outreach tab.` });
      } else if (action === "book_meeting") {
        toast({ title: "Meeting booked", description: "Find the AI summary in the Meetings tab." });
      } else {
        toast({ title: "Parked in nurture", description: "You can revisit this thread later." });
      }
    } catch (err) {
      toast({ title: "Action failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyRow(null);
    }
  }

  if (outreach === null) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="text-gold" />
      </div>
    );
  }

  return (
    <div className="mt-6">
      {/* Top bar */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div className="min-w-0">
          <p className="font-medium tracking-tight">Reply inbox</p>
          <p className="mt-0.5 text-xs text-inkmuted">
            {sentCount > 0
              ? `${sentCount} sent email${sentCount === 1 ? "" : "s"} awaiting a reply · ${replies.length} repl${replies.length === 1 ? "y" : "ies"} received`
              : "Send outreach first — then replies land here with an AI intent tag."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="hidden border-line font-mono text-[9px] uppercase tracking-widest text-inkfaint sm:inline-flex">
            Demo simulation
          </Badge>
          <Button onClick={() => void simulate()} disabled={seeding} variant="outline" className="border-goldline text-gold hover:bg-goldsoft">
            {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
            {seeding ? "Receiving…" : "Simulate incoming replies"}
          </Button>
        </div>
      </div>

      {/* Inbox */}
      <div className="mt-4 space-y-3">
        {replies.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="The inbox is empty"
            description="This is how the loop works: generate drafts in Outreach, approve and send them (delivery is simulated in the demo), then simulate incoming replies. Each reply is classified — HIGH INTENT, INFO, NOT NOW or OOO — and high-intent ones convert to meetings in two clicks."
            action={
              sentCount > 0 ? (
                <Button onClick={() => void simulate()} disabled={seeding}>
                  {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Simulate incoming replies
                </Button>
              ) : undefined
            }
          />
        ) : (
          replies.map((row) => {
            const isHighIntent = row.replyIntent === "high_intent" || row.replyIntent === "info";
            const alreadyHandled = row.status === "meeting" || row.status === "nurture";
            return (
              <div key={row.id} className="glass rounded-xl p-4 transition-colors hover:border-line2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-tight">{row.prospect.name}</span>
                      <IntentTag intent={row.replyIntent} />
                      {row.status === "meeting" && (
                        <Badge variant="outline" className="border-gold bg-gold font-mono text-[9px] uppercase tracking-widest text-[var(--on-gold)]">
                          MEETING SET
                        </Badge>
                      )}
                      {row.status === "nurture" && (
                        <Badge variant="outline" className="border-line2 bg-ink/5 font-mono text-[9px] uppercase tracking-widest text-inkmuted">
                          NURTURE
                        </Badge>
                      )}
                      <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                        {row.sentAt ? `replied to ${new Date(row.sentAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-inkmuted">{row.prospect.title ? `${row.prospect.title} · ` : ""}{row.prospect.company || "—"}</p>
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-line bg-ink/[0.03] px-3.5 py-2.5">
                      <Quote className="mt-0.5 h-3.5 w-3.5 flex-none text-inkfaint" />
                      <p className="text-sm leading-relaxed text-inkmuted">&ldquo;{row.replyText}&rdquo;</p>
                    </div>
                  </div>
                  {!alreadyHandled && (
                    <div className="flex flex-none flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant={isHighIntent ? "outline" : "ghost"}
                        className={cn("h-8", isHighIntent && "border-goldline text-gold hover:bg-goldsoft")}
                        disabled={busyRow === row.id}
                        onClick={() => void act(row, "offer_slots")}
                      >
                        {busyRow === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarPlus className="h-3.5 w-3.5" />} Offer slots
                      </Button>
                      <Button size="sm" className="h-8" disabled={busyRow === row.id} onClick={() => void act(row, "book_meeting")}>
                        {busyRow === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarCheck className="h-3.5 w-3.5" />} Book meeting
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 text-inkfaint" disabled={busyRow === row.id} onClick={() => void act(row, "nurture")}>
                        {busyRow === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock3 className="h-3.5 w-3.5" />} Nurture
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
