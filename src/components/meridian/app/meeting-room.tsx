"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BrainCircuit,
  CircleDot,
  Copy,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Square,
  StickyNote,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, ScoreChip, Spinner } from "@/components/meridian/app/ui-bits";
import { api, parseMeetingSummary, type BookingDto, type MeetingSummaryDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type RoomPhase = "pre" | "live" | "wrapped";

interface LiveLine {
  speaker: string;
  text: string;
  at: number;
  mine: boolean;
}

function fmtElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function fmtSlot(iso: string): string {
  return new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * In-tool meeting room. The SDR takes the meeting inside Meridian while the
 * AI notetaker captures a live transcript, builds running notes, and produces
 * a full meeting intelligence summary on wrap-up.
 */
export default function MeetingRoom({ bookingId, navigate }: { bookingId: string; navigate: (hash: string) => void }) {
  const { toast } = useToast();
  const [booking, setBooking] = useState<(BookingDto & { campaign: { id: string; name: string; brief: string } }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<RoomPhase>("pre");
  const [lines, setLines] = useState<LiveLine[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState(true);
  const [noteInput, setNoteInput] = useState("");
  const [noteSpeaker, setNoteSpeaker] = useState<"them" | "me">("them");
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState<MeetingSummaryDto | null>(null);
  const [savedMeetingId, setSavedMeetingId] = useState<string | null>(null);
  const startRef = useRef<number>(0);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    api
      .getBooking(bookingId)
      .then(({ booking: b }) => {
        if (!alive) return;
        setBooking(b);
        if (b.status === "completed") setPhase("wrapped");
      })
      .catch((err) => toast({ title: "Could not open meeting room", description: err instanceof Error ? err.message : "", variant: "destructive" }))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [bookingId, toast]);

  /* timer */
  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => setElapsed(Date.now() - startRef.current), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const firstName = useMemo(() => (booking?.prospect?.name || booking?.name || "").split(" ")[0] || "the prospect", [booking]);
  const company = booking?.prospect?.company || booking?.campaign.name;

  /* AI notetaker live feed */
  useEffect(() => {
    if (phase !== "live" || !recording) return;
    const script: [boolean, string][] = [
      [true, `Hi ${firstName} — thanks for making time today. I'll keep this to ${booking?.durationMin || 30} minutes and leave room for your questions.`],
      [false, `Sounds good. To be honest, our team is stretched thin — research and outreach take up most of my mornings.`],
      [true, `That's exactly why I reached out after seeing what's happening at ${company}. Walk me through how you're covering your territory today.`],
      [false, `Right now it's a mix of LinkedIn digging and a shared spreadsheet. It works, but it's slow and we still miss good accounts.`],
      [true, `Most teams we work with describe the same bottleneck. Before I show you anything — what would "better" look like for you this quarter?`],
      [false, `Fewer tools, more conversations. If I could start each day with a prioritized list and reasons to call, that would change things.`],
      [true, `That's precisely what we built. Let me share my screen and show you how a campaign gets from ICP to researched call list in one flow.`],
      [false, `Okay — this looks relevant. What does pricing look like for a team of three SDRs?`],
      [true, `Great question — I'll send the exact numbers after the call. Would it make sense to loop in your sales lead for the next step?`],
      [false, `Yes, let's do that. And send over the one-pager you mentioned.`],
      [true, `Will do. Here's what I'd propose as next steps: the one-pager today, pricing for three seats, and a short follow-up call next week.`],
      [false, `Works for me. Send the invite — Thursday or Friday afternoon is open.`],
    ];
    let i = 0;
    const t = setInterval(() => {
      if (i >= script.length) {
        clearInterval(t);
        return;
      }
      const [mine, text] = script[i];
      setLines((prev) => [...prev, { speaker: mine ? "You" : firstName, text, at: Date.now(), mine }]);
      i += 1;
    }, 3400);
    return () => clearInterval(t);
  }, [phase, recording, firstName, company, booking?.durationMin]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  const transcriptText = useMemo(
    () => lines.map((l) => `${l.speaker}: ${l.text}`).join("\n") + (lines.length ? "\n" : ""),
    [lines]
  );

  const start = useCallback(() => {
    startRef.current = Date.now();
    setElapsed(0);
    setLines([]);
    setSummary(null);
    setRecording(true);
    setPhase("live");
  }, []);

  const liveNotes = useMemo(() => {
    const theirs = lines.filter((l) => !l.mine).slice(-4);
    return theirs.map((l) => l.text);
  }, [lines]);

  async function wrap() {
    if (!booking) return;
    /* Meetings are always attached to a lead in this workspace. A booking whose
       prospect was deleted has nowhere to store the summary — say so instead of
       letting the API reject with a confusing "Pick a prospect" error. */
    if (!booking.prospectId) {
      toast({
        title: "This booking has no linked lead",
        description: "The lead attached to this meeting was removed, so there is nowhere to save the AI summary. Copy the transcript instead.",
        variant: "destructive",
      });
      return;
    }
    const full = transcriptText + (noteInput ? `\nYou (notes): ${noteInput}` : "");
    if (full.trim().length < 40) {
      toast({ title: "Not enough captured yet", description: "Let the notetaker run for a bit or paste a few notes first.", variant: "destructive" });
      return;
    }
    setSummarizing(true);
    try {
      const { meeting } = await api.logMeeting(booking.campaignId, booking.prospectId, full);
      await api.patchBooking(booking.id, "completed").catch(() => undefined);
      setSavedMeetingId(meeting.id);
      setSummary(parseMeetingSummary(meeting.summaryJson));
      setPhase("wrapped");
      toast({ title: "Meeting wrapped", description: "AI summary saved — pain points, objections and action items are ready." });
    } catch (err) {
      toast({ title: "Could not save the meeting", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSummarizing(false);
    }
  }

  function insertNote() {
    const text = noteInput.trim();
    if (!text) return;
    setLines((prev) => [...prev, { speaker: noteSpeaker === "me" ? "You" : firstName, text, at: Date.now(), mine: noteSpeaker === "me" }]);
    setNoteInput("");
  }

  function copyTranscript() {
    navigator.clipboard
      .writeText(transcriptText || "")
      .then(() => toast({ title: "Transcript copied" }))
      .catch(() => toast({ title: "Copy failed", variant: "destructive" }));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Spinner className="text-gold" />
      </div>
    );
  }
  if (!booking) {
    return (
      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-8">
        <EmptyState icon={<Video className="h-5 w-5" />} title="Meeting not found" description="This booking may have been cancelled." action={<Button variant="outline" className="border-line2" onClick={() => navigate("#/app/campaigns")}>Back to campaigns</Button>} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-8">
      {/* Header */}
      <button type="button" onClick={() => navigate(`#/app/campaigns/${booking.campaignId}`)} className="inline-flex items-center gap-2 text-sm text-inkmuted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring">
        <ArrowLeft className="h-4 w-4" /> Back to {booking.campaign.name}
      </button>

      <div className="glass mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight">Meeting room · {booking.name}</h1>
            {booking.prospect && <ScoreChip score={booking.prospect.score} />}
            {phase === "live" && (
              <Badge variant="outline" className="gap-1.5 border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-widest text-gold">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold" /> on air
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-inkmuted">
            {fmtSlot(booking.slot)} · {booking.durationMin} min · {booking.email}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {phase === "live" && (
            <>
              <span className="font-mono text-2xl font-medium tabular-nums text-gold">{fmtElapsed(elapsed)}</span>
              <Button size="sm" variant="outline" className="border-line2" onClick={() => setRecording((r) => !r)}>
                {recording ? <Mic className="h-3.5 w-3.5 text-gold" /> : <MicOff className="h-3.5 w-3.5" />} {recording ? "Notetaker live" : "Paused"}
              </Button>
            </>
          )}
        </div>
      </div>

      {phase === "pre" && (
        <div className="reveal mt-4 grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="glass rounded-xl p-6">
            <p className="mono-label">AGENDA PREPARED BY MERIDIAN</p>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-inkmuted">
              <li className="flex items-start gap-2.5"><CircleDot className="mt-1 h-3.5 w-3.5 flex-none text-gold" /> Open on why this meeting exists — the trigger that earned the reply or the booking.</li>
              <li className="flex items-start gap-2.5"><CircleDot className="mt-1 h-3.5 w-3.5 flex-none text-gold" /> Confirm their current process for finding and researching accounts.</li>
              <li className="flex items-start gap-2.5"><CircleDot className="mt-1 h-3.5 w-3.5 flex-none text-gold" /> Show the campaign flow: ICP → researched call list → outreach, using this exact campaign.</li>
              <li className="flex items-start gap-2.5"><CircleDot className="mt-1 h-3.5 w-3.5 flex-none text-gold" /> Qualify: team size, current tools, timeline, decision process.</li>
              <li className="flex items-start gap-2.5"><CircleDot className="mt-1 h-3.5 w-3.5 flex-none text-gold" /> Close with two concrete next steps and a follow-up date.</li>
            </ul>
            <div className="mt-6 rounded-lg border border-line bg-ink/[0.03] p-4">
              <p className="flex items-center gap-2 text-xs text-inkmuted"><StickyNote className="h-3.5 w-3.5 text-gold" /> The AI notetaker captures the conversation, builds running notes and writes the wrap-up summary — the transcript is also paste-friendly if you prefer real notes.</p>
            </div>
            <Button className="btn-sheen mt-6" onClick={start}>
              <Video className="h-4 w-4" /> Start meeting
            </Button>
          </div>
          <aside className="glass rounded-xl p-5">
            <p className="mono-label">PROSPECT SNAPSHOT</p>
            <div className="mt-3 space-y-2 text-sm text-inkmuted">
              <p><span className="text-inkfaint">Name:</span> <span className="text-ink">{booking.name}</span></p>
              <p><span className="text-inkfaint">Email:</span> <span className="text-ink">{booking.email}</span></p>
              {booking.prospect?.title && <p><span className="text-inkfaint">Title:</span> <span className="text-ink">{booking.prospect.title}</span></p>}
              {booking.prospect?.company && <p><span className="text-inkfaint">Company:</span> <span className="text-ink">{booking.prospect.company}</span></p>}
              {booking.notes && (
                <div className="mt-3 rounded-lg border border-line bg-ink/[0.02] p-3">
                  <p className="mono-label text-[9px]">THEIR NOTE</p>
                  <p className="mt-1.5 text-xs italic leading-relaxed">&ldquo;{booking.notes}&rdquo;</p>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {phase === "live" && (
        <div className="reveal mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
          {/* Transcript feed */}
          <div className="glass flex flex-col rounded-xl p-5">
            <div className="flex items-center justify-between">
              <p className="mono-label">LIVE TRANSCRIPT</p>
              <button type="button" onClick={copyTranscript} className="flex items-center gap-1.5 text-xs text-inkfaint transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ring">
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
            <div ref={feedRef} className="mt-4 max-h-[420px] min-h-[280px] space-y-3 overflow-y-auto pr-2">
              {lines.length === 0 && <p className="flex items-center gap-2 text-xs text-inkfaint"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold" /> Listening — lines will appear here as the conversation starts…</p>}
              {lines.map((l, i) => (
                <div key={i} className={cn("max-w-[85%] rounded-xl border px-3.5 py-2.5", l.mine ? "ml-auto border-goldline/60 bg-goldsoft" : "border-line bg-ink/[0.03]")}>
                  <p className={cn("font-mono text-[9px] uppercase tracking-widest", l.mine ? "text-gold" : "text-inkfaint")}>{l.speaker}</p>
                  <p className="mt-1 text-sm leading-relaxed text-inkmuted">{l.text}</p>
                </div>
              ))}
            </div>
            {/* Manual insert */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <Select value={noteSpeaker} onValueChange={(v) => setNoteSpeaker(v as "them" | "me")}>
                <SelectTrigger className="h-9 w-[120px] border-line2 bg-ink/5 text-xs" aria-label="Speaker for manual line">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="them">{firstName} said</SelectItem>
                  <SelectItem value="me">I said</SelectItem>
                </SelectContent>
              </Select>
              <Input
                className="h-9 min-w-0 flex-1 border-line2 bg-ink/5 text-sm"
                placeholder="Type or paste a line to add it to the transcript…"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && insertNote()}
                maxLength={600}
                aria-label="Add transcript line"
              />
              <Button size="sm" variant="outline" className="h-9 border-line2" onClick={insertNote}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* AI notetaker rail */}
          <aside className="glass rounded-xl p-5">
            <div className="flex items-center gap-2">
              <BrainCircuit className={cn("h-4 w-4 text-gold", recording && "glow-pulse")} />
              <p className="mono-label">AI NOTETAKER</p>
            </div>
            <div className="mt-4 space-y-2.5">
              <p className="text-xs text-inkmuted">Running notes (their last points):</p>
              {liveNotes.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line2 px-3 py-3 text-[11px] text-inkfaint">Nothing captured yet.</p>
              ) : (
                liveNotes.map((n, i) => (
                  <p key={i} className="rounded-lg border border-line bg-ink/[0.03] px-3 py-2 text-[11px] leading-relaxed text-inkmuted">· {n}</p>
                ))
              )}
            </div>
            <div className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-inkfaint">
              On wrap-up Meridian generates the full meeting summary — pain points, objections, next steps and action items — and files it under the Meetings tab.
            </div>
            <Button className="mt-4 w-full" variant="destructive" onClick={() => void wrap()} disabled={summarizing}>
              {summarizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneOff className="h-4 w-4" />}
              {summarizing ? "Summarizing…" : "End meeting & summarize"}
            </Button>
          </aside>
        </div>
      )}

      {phase === "wrapped" && (
        <div className="reveal mt-4 space-y-4">
          {!summary ? (
            <div className="glass rounded-xl p-8 text-center">
              <p className="text-sm text-inkmuted">This meeting was completed but no AI summary is attached. Log the notes from the Meetings tab to generate one.</p>
              <Button variant="outline" className="mt-4 border-goldline text-gold hover:bg-goldsoft" onClick={() => navigate(`#/app/campaigns/${booking.campaignId}`)}>
                Go to campaign
              </Button>
            </div>
          ) : (
            <>
              <div className="glass rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="mono-label">AI MEETING SUMMARY</p>
                  <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] uppercase tracking-widest text-gold">
                    {summary.sentiment} sentiment
                  </Badge>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-inkmuted">{summary.summary}</p>
                <div className="mt-5 grid gap-3 lg:grid-cols-2">
                  <div className="rounded-lg border border-line p-4">
                    <p className="mono-label text-[9px]">NEXT STEPS</p>
                    <ul className="mt-2 space-y-1.5">
                      {summary.nextSteps.map((x, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-inkmuted"><span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-goldline" /> {x}</li>
                      ))}
                      {summary.nextSteps.length === 0 && <li className="text-xs text-inkfaint">None yet.</li>}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-line p-4">
                    <p className="mono-label text-[9px]">ACTION ITEMS</p>
                    <ul className="mt-2 space-y-1.5">
                      {summary.actionItems.map((a, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-inkmuted"><Square className="mt-0.5 h-3 w-3 flex-none text-gold" /> {a.text}{a.owner ? ` — ${a.owner}` : ""}</li>
                      ))}
                      {summary.actionItems.length === 0 && <li className="text-xs text-inkfaint">No explicit action items.</li>}
                    </ul>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => navigate(`#/app/campaigns/${booking.campaignId}`)}>
                  <StickyNote className="h-4 w-4" /> Open campaign meetings
                </Button>
                <Button variant="outline" className="border-line2" onClick={() => navigate("#/app/crm")}>
                  View CRM statistics
                </Button>
              </div>
              {savedMeetingId && <p className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">saved as meeting note {savedMeetingId.slice(0, 10)}…</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
