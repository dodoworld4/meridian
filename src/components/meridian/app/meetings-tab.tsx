"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Loader2, Plus, ChevronDown, CircleDot, CheckSquare, Square, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, ScoreChip, Spinner } from "@/components/meridian/app/ui-bits";
import { api, parseMeetingSummary, type MeetingDto, type ProspectDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

function SentimentDot({ sentiment }: { sentiment: string }) {
  const cls =
    sentiment === "positive"
      ? "bg-gold"
      : sentiment === "negative"
        ? "bg-destructive"
        : "bg-[color:var(--amber)]";
  return <span className={cn("h-2 w-2 flex-none rounded-full", cls)} title={`${sentiment} sentiment`} />;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mono-label text-[9px]">{children}</p>;
}

export default function MeetingsTab({ campaignId, prospects, onChanged }: { campaignId: string; prospects: ProspectDto[]; onChanged?: () => void }) {
  const { toast } = useToast();
  const [meetings, setMeetings] = useState<MeetingDto[] | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [prospectId, setProspectId] = useState<string>("");
  const [transcript, setTranscript] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const res = await api.listMeetings(campaignId);
      setMeetings(res.meetings);
    } catch {
      setMeetings([]);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const eligibleProspects = useMemo(
    () => prospects.filter((p) => ["researched", "contacted", "qualified", "meeting"].includes(p.status)),
    [prospects]
  );
  const canSubmit = transcript.trim().length >= 40 && Boolean(prospectId) && !submitting;

  async function submit() {
    setSubmitting(true);
    try {
      const res = await api.logMeeting(campaignId, prospectId, transcript.trim());
      await load();
      onChanged?.();
      setDialogOpen(false);
      setTranscript("");
      setProspectId("");
      setExpandedId(res.meeting.id);
      toast({ title: "Meeting logged", description: "AI summarized the notes — pain points, objections and action items are ready." });
    } catch (err) {
      toast({ title: "Could not log meeting", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  function toggleCheck(key: string) {
    setCheckedItems((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  if (meetings === null) {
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
          <p className="font-medium tracking-tight">Meeting intelligence</p>
          <p className="mt-0.5 text-xs text-inkmuted">
            {meetings.length === 0
              ? "Log a call and AI turns the raw notes into a summary, pain points and action items."
              : `${meetings.length} logged meeting${meetings.length === 1 ? "" : "s"} — everything feeds the Sales Memory on Command Center.`}
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" /> Log meeting
        </Button>
      </div>

      {/* Meeting list */}
      <div className="mt-4 space-y-3">
        {meetings.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title="No meetings logged yet"
            description="After a discovery call, paste the transcript or your raw notes here. Meridian summarizes the deal, extracts pain points, objections and next steps, and keeps a checkable action list."
            action={
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4" /> Log your first meeting
              </Button>
            }
          />
        ) : (
          meetings.map((m) => {
            const summary = parseMeetingSummary(m.summaryJson);
            const expanded = expandedId === m.id;
            return (
              <div key={m.id} className={cn("glass rounded-xl p-4 transition-colors hover:border-line2", expanded && "border-line2")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tracking-tight">{m.prospect.name}</span>
                      <ScoreChip score={m.prospect.score} />
                      <Badge variant="outline" className="gap-1.5 border-line2 bg-ink/5 font-mono text-[10px] uppercase tracking-wider text-inkmuted">
                        <SentimentDot sentiment={summary?.sentiment || "neutral"} />
                        {summary?.sentiment || "neutral"}
                      </Badge>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                        {new Date(m.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-inkmuted">{m.prospect.title ? `${m.prospect.title} · ` : ""}{m.prospect.company || "—"}</p>
                    {summary && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-inkmuted">{summary.summary}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label={expanded ? "Collapse meeting summary" : "Expand meeting summary"}
                    onClick={() => setExpandedId(expanded ? null : m.id)}
                    className="rounded-md p-1.5 text-inkfaint transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
                  </button>
                </div>

                {expanded && summary && (
                  <div className="mt-4 grid gap-3 border-t border-line pt-4 lg:grid-cols-2">
                    <div className="rounded-lg border border-line bg-ink/[0.03] p-4 lg:col-span-2">
                      <SectionLabel>SUMMARY</SectionLabel>
                      <p className="mt-2 text-sm leading-relaxed text-inkmuted">{summary.summary}</p>
                    </div>
                    <div className="rounded-lg border border-line p-4">
                      <SectionLabel>PAIN POINTS</SectionLabel>
                      <ul className="mt-2 space-y-1.5">
                        {summary.painPoints.map((x, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-inkmuted">
                            <CircleDot className="mt-1 h-3 w-3 flex-none text-gold" /> {x}
                          </li>
                        ))}
                        {summary.painPoints.length === 0 && <li className="text-xs text-inkfaint">None captured.</li>}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-line p-4">
                      <SectionLabel>OBJECTIONS</SectionLabel>
                      <ul className="mt-2 space-y-1.5">
                        {summary.objections.map((x, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-inkmuted">
                            <CircleDot className="mt-1 h-3 w-3 flex-none text-[color:var(--amber)]" /> {x}
                          </li>
                        ))}
                        {summary.objections.length === 0 && <li className="text-xs text-inkfaint">None raised.</li>}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-line p-4">
                      <SectionLabel>NEXT STEPS</SectionLabel>
                      <ul className="mt-2 space-y-1.5">
                        {summary.nextSteps.map((x, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-inkmuted">
                            <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-goldline" /> {x}
                          </li>
                        ))}
                        {summary.nextSteps.length === 0 && <li className="text-xs text-inkfaint">None yet.</li>}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-line p-4">
                      <SectionLabel>ACTION ITEMS</SectionLabel>
                      <ul className="mt-2 space-y-1.5">
                        {summary.actionItems.map((a, i) => {
                          const key = `${m.id}-${i}`;
                          const checked = checkedItems.has(key);
                          return (
                            <li key={i}>
                              <button
                                type="button"
                                onClick={() => toggleCheck(key)}
                                className="flex w-full items-start gap-2 rounded-md px-1 py-0.5 text-left text-sm transition-colors hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                {checked ? <CheckSquare className="mt-0.5 h-3.5 w-3.5 flex-none text-gold" /> : <Square className="mt-0.5 h-3.5 w-3.5 flex-none text-inkfaint" />}
                                <span className={cn("text-inkmuted", checked && "text-inkfaint line-through")}>{a.text}</span>
                                {a.owner && (
                                  <Badge variant="outline" className="ml-auto flex-none border-line font-mono text-[9px] uppercase tracking-wider text-inkfaint">
                                    {a.owner}
                                  </Badge>
                                )}
                              </button>
                            </li>
                          );
                        })}
                        {summary.actionItems.length === 0 && <li className="text-xs text-inkfaint">No explicit action items.</li>}
                      </ul>
                    </div>
                    <details className="rounded-lg border border-line bg-ink/[0.02] p-4 lg:col-span-2">
                      <summary className="cursor-pointer text-xs text-inkfaint">View original transcript / notes</summary>
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-inkfaint">{m.transcript}</p>
                    </details>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Log meeting dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => !o && setDialogOpen(false)}>
        <DialogContent className="max-w-[640px] border-line bg-popover p-0">
          <DialogHeader className="border-b border-line px-6 pb-4 pt-5">
            <DialogTitle className="tracking-tight">Log a meeting</DialogTitle>
            <DialogDescription className="text-inkmuted">
              Paste the call transcript or your raw notes. AI summarizes the deal and updates the prospect to &ldquo;meeting&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6 py-5">
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Prospect</Label>
              <Select value={prospectId} onValueChange={setProspectId}>
                <SelectTrigger className="border-line2 bg-ink/5" aria-label="Meeting prospect">
                  <SelectValue placeholder="Pick a researched lead…" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleProspects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} {p.company ? `· ${p.company}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="meeting-transcript" className="text-xs text-inkfaint">
                  Transcript / notes
                </Label>
                <span className={cn("font-mono text-[10px]", transcript.trim().length >= 40 ? "text-gold" : "text-inkfaint")}>
                  {transcript.trim().length}/40 min
                </span>
              </div>
              <Textarea
                id="meeting-transcript"
                className="min-h-[220px] border-line2 bg-ink/5 text-sm leading-relaxed"
                placeholder={"Sarah: \"...\"\nYou: \"...\"\nSarah: \"...\""}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                maxLength={20000}
              />
              <p className="flex items-center gap-1.5 text-[11px] text-inkfaint">
                <StickyNote className="h-3 w-3" /> Paste-friendly: raw speaker lines, bullet notes or a full transcript all work.
              </p>
            </div>
            <Button className="w-full" disabled={!canSubmit} onClick={() => void submit()}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
              {submitting ? "Summarizing…" : "Log meeting & summarize"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
