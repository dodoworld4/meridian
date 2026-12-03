"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock3, Globe2, Loader2, UserRound, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MeridianLogo } from "@/components/meridian/landing/logo";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type BookingPageDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function fmtSlot(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Public prospect-facing booking page — reached via the SDR's Meeting Link
 * (#/book/<campaignId>). No auth required.
 */
export default function BookingPageView({ campaignId, onBack }: { campaignId: string; onBack?: () => void }) {
  const [page, setPage] = useState<BookingPageDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{ slot: string; durationMin: number } | null>(null);

  const load = useCallback(() => {
    setError(null);
    api
      .getBookingPage(campaignId)
      .then(setPage)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this booking page."));
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeDay = useMemo(() => {
    if (!page || !selectedSlot) return null;
    return page.days.find((d) => d.slots.includes(selectedSlot)) || null;
  }, [page, selectedSlot]);

  async function confirm() {
    if (!selectedSlot) return;
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid work email.");
      return;
    }
    setSubmitting(true);
    try {
      await api.submitBooking(campaignId, { name: name.trim(), email: email.trim(), slot: selectedSlot, notes: notes.trim() || undefined });
      setConfirmed({ slot: selectedSlot, durationMin: page?.slotMin || 30 });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Booking failed. Please try again.");
      setSelectedSlot(null);
      void load();
    } finally {
      setSubmitting(false);
    }
  }

  const tz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ");
    } catch {
      return "your local time";
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-bgbg">
      {/* Top bar */}
      <header className="border-b border-line bg-bg2/60">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between px-4 sm:px-8">
          <MeridianLogo />
          {onBack && (
            <Button variant="ghost" size="sm" className="text-inkmuted" onClick={onBack}>
              <ArrowLeft className="h-3.5 w-3.5" /> Back to app
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 py-10 sm:px-8">
        {error ? (
          <EmptyState
            icon={<CalendarCheck className="h-5 w-5" />}
            title="Booking page unavailable"
            description={error}
            action={onBack ? <Button variant="outline" className="border-line2" onClick={onBack}>Go back</Button> : undefined}
          />
        ) : !page ? (
          <div className="flex items-center justify-center py-28">
            <Spinner className="text-gold" />
          </div>
        ) : confirmed ? (
          <div className="reveal mx-auto max-w-[560px]">
            <div className="card-float rounded-3xl p-8 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-goldline bg-goldsoft">
                <CheckCircle2 className="h-7 w-7 text-gold" />
              </span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">Meeting confirmed</h1>
              <p className="mt-2 text-sm leading-relaxed text-inkmuted">
                {page.host} will meet you on{" "}
                <span className="text-ink">
                  {new Date(confirmed.slot).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })} at{" "}
                  {fmtSlot(confirmed.slot)}
                </span>{" "}
                ({tz}). A calendar invite would land in your inbox in a live deployment — the SDR is already notified inside Meridian.
              </p>
              <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-bg2/60 p-4">
                  <p className="mono-label text-[9px]">WHAT</p>
                  <p className="mt-1.5 text-sm font-medium tracking-tight">{page.campaign.name}</p>
                  <p className="mt-0.5 text-xs text-inkmuted">{confirmed.durationMin} minute intro call</p>
                </div>
                <div className="rounded-xl border border-line bg-bg2/60 p-4">
                  <p className="mono-label text-[9px]">WHO</p>
                  <p className="mt-1.5 text-sm font-medium tracking-tight">{page.host}</p>
                  <p className="mt-0.5 text-xs text-inkmuted">{page.company || "Meridian"}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            {/* Host panel */}
            <aside>
              <div className="card-float rounded-3xl p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full border border-goldline bg-goldsoft">
                    <UserRound className="h-5 w-5 text-gold" />
                  </span>
                  <div>
                    <p className="font-semibold tracking-tight">{page.host}</p>
                    <p className="text-xs text-inkmuted">{page.company || "Meridian"}</p>
                  </div>
                </div>
                <h1 className="mt-5 text-xl font-semibold leading-snug tracking-tight">{page.campaign.name}</h1>
                {page.intro && <p className="mt-2 text-sm leading-relaxed text-inkmuted">{page.intro}</p>}
                <div className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm text-inkmuted">
                  <p className="flex items-center gap-2.5">
                    <Clock3 className="h-3.5 w-3.5 text-gold" /> {page.slotMin} minutes
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Globe2 className="h-3.5 w-3.5 text-gold" /> {tz}
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Video className="h-3.5 w-3.5 text-gold" /> Meridian meeting room + AI notetaker
                  </p>
                </div>
              </div>
            </aside>

            {/* Slot picker */}
            <section className="min-w-0">
              <div className="card-float rounded-3xl p-6">
                <p className="mono-label">SELECT A DATE &amp; TIME</p>
                <div className="mt-4 flex max-h-[320px] gap-3 overflow-x-auto pb-2">
                  {page.days.slice(0, 10).map((day) => {
                    const d = new Date(day.date + "T12:00:00");
                    const isSelectedDay = activeDay?.date === day.date;
                    return (
                      <div
                        key={day.date}
                        className={cn(
                          "w-[148px] flex-none rounded-xl border p-3.5 transition-colors",
                          isSelectedDay ? "border-goldline bg-goldsoft" : "border-line bg-bg2/60 hover:border-line2"
                        )}
                      >
                        <p className="text-center font-mono text-[10px] uppercase tracking-wider text-inkfaint">
                          {DAY_LABELS[d.getDay()]}
                        </p>
                        <p className={cn("mt-0.5 text-center text-lg font-semibold tracking-tight", isSelectedDay && "text-gold")}>
                          {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()}
                        </p>
                        <div className="mt-3 max-h-[180px] space-y-1.5 overflow-y-auto pr-1">
                          {day.slots.map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => setSelectedSlot(slot)}
                              className={cn(
                                "w-full whitespace-nowrap rounded-full border px-2 py-1.5 text-center font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                                selectedSlot === slot
                                  ? "border-gold bg-gold text-[var(--on-gold)]"
                                  : "border-line2 bg-transparent text-gold hover:border-goldline hover:bg-goldsoft"
                              )}
                            >
                              {fmtSlot(slot)}
                            </button>
                          ))}
                          {day.slots.length === 0 && <p className="py-3 text-center text-[11px] text-inkfaint">Fully booked</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-inkfaint">Scroll sideways for more days · all times shown in {tz}</p>

                {selectedSlot && (
                  <div className="reveal mt-6 border-t border-line pt-6">
                    <p className="text-sm text-inkmuted">
                      You picked{" "}
                      <span className="font-medium text-ink">
                        {new Date(selectedSlot).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })} at {fmtSlot(selectedSlot)}
                      </span>
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="bk-name" className="text-xs text-inkfaint">Your name</Label>
                        <Input id="bk-name" className="rounded-xl border-line bg-bg2/50" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Cooper" maxLength={80} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="bk-email" className="text-xs text-inkfaint">Work email</Label>
                        <Input id="bk-email" type="email" className="rounded-xl border-line bg-bg2/50" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@company.com" maxLength={200} />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="bk-notes" className="text-xs text-inkfaint">Anything to prepare? (optional)</Label>
                        <Textarea id="bk-notes" className="min-h-[72px] rounded-xl border-line bg-bg2/50" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Context, agenda items, or questions for the call…" />
                      </div>
                    </div>
                    {formError && <p className="mt-3 text-xs text-destructive">{formError}</p>}
                    <Button
                      className="mt-4 h-11 w-full rounded-full bg-lime font-semibold text-limeink shadow-[0_10px_28px_-12px_rgba(95,47,180,0.55)] hover:bg-lime hover:brightness-110 sm:w-auto"
                      onClick={() => void confirm()}
                      disabled={submitting}
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarCheck className="h-4 w-4" />}
                      {submitting ? "Confirming…" : "Confirm meeting"}
                    </Button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-line py-5 text-center">
        <p className="text-xs text-inkfaint">Powered by Meridian — scheduling that works while your SDRs sell.</p>
      </footer>
    </div>
  );
}
