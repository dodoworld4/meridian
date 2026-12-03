"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  CalendarX2,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  PauseCircle,
  PlayCircle,
  Radio,
  Timer,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { EmptyState, Spinner } from "@/components/meridian/app/ui-bits";
import { api, type BookingDto, type BookingSettingsDto } from "@/lib/client-api";
import { cn } from "@/lib/utils";

const DAY_CHIPS = [
  { v: 1, label: "Mon" },
  { v: 2, label: "Tue" },
  { v: 3, label: "Wed" },
  { v: 4, label: "Thu" },
  { v: 5, label: "Fri" },
  { v: 6, label: "Sat" },
  { v: 0, label: "Sun" },
];

function fmtSlot(iso: string): string {
  return new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/**
 * "Meeting Link" tab — the SDR's shareable booking page config + incoming bookings.
 * Prospects open the public link (#/book/<campaignId>) and self-serve a slot.
 */
export default function BookingTab({
  campaignId,
  campaignName,
  navigate,
  onChanged,
}: {
  campaignId: string;
  campaignName: string;
  navigate: (hash: string) => void;
  onChanged?: () => void;
}) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<BookingSettingsDto | null>(null);
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyBooking, setBusyBooking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.getCampaignBooking(campaignId);
      setSettings(res.settings);
      setBookings(res.bookings);
    } catch {
      setSettings(null);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  const link = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}${window.location.pathname}#/book/${campaignId}`;
  }, [campaignId]);

  const upcoming = useMemo(() => bookings.filter((b) => b.status === "scheduled").sort((a, b) => a.slot.localeCompare(b.slot)), [bookings]);
  const past = useMemo(() => bookings.filter((b) => b.status !== "scheduled").sort((a, b) => b.slot.localeCompare(a.slot)), [bookings]);

  function patch<K extends keyof BookingSettingsDto>(key: K, value: BookingSettingsDto[K]) {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await api.saveBookingSettings(campaignId, settings);
      setSettings(res.settings);
      toast({ title: settings.enabled ? "Meeting Link is live" : "Meeting Link paused", description: settings.enabled ? "Prospects can now book you via the shareable link." : "The public booking page now shows a paused notice." });
    } catch (err) {
      toast({ title: "Could not save settings", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast({ title: "Link copied", description: "Paste it into emails, LinkedIn messages or your calendar invites." });
    } catch {
      toast({ title: "Copy failed", description: "Select the link text and copy manually.", variant: "destructive" });
    }
  }

  async function act(booking: BookingDto, status: "completed" | "cancelled") {
    setBusyBooking(booking.id);
    try {
      await api.patchBooking(booking.id, status);
      await load();
      onChanged?.();
      toast({ title: status === "completed" ? "Meeting marked completed" : "Booking cancelled", description: status === "completed" ? "The AI summary can be generated from the Meetings tab." : "The slot is open again on your booking page." });
    } catch (err) {
      toast({ title: "Action failed", description: err instanceof Error ? err.message : "", variant: "destructive" });
    } finally {
      setBusyBooking(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="text-gold" />
      </div>
    );
  }
  if (!settings) {
    return (
      <div className="mt-6">
        <EmptyState icon={<Link2 className="h-5 w-5" />} title="Booking settings unavailable" description="Could not load the Meeting Link configuration for this campaign." />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      {/* Hero row: live status + link */}
      <div className={cn("glass relative overflow-hidden rounded-xl p-5", settings.enabled && "border-goldline")}>
        {settings.enabled && <span className="scanline" aria-hidden />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={cn("flex size-10 items-center justify-center rounded-full border", settings.enabled ? "border-goldline bg-goldsoft" : "border-line2 bg-ink/5")}>
              {settings.enabled ? <Radio className="h-4.5 w-4.5 text-gold" /> : <PauseCircle className="h-4.5 w-4.5 text-inkfaint" />}
            </span>
            <div>
              <p className="font-medium tracking-tight">
                Meeting Link {settings.enabled ? <span className="ml-1.5 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-gold"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold" /> live</span> : <span className="ml-1.5 font-mono text-[10px] uppercase tracking-widest text-inkfaint">paused</span>}
              </p>
              <p className="text-xs text-inkmuted">{campaignName} · {settings.slotMin}-min meetings · {upcoming.length} upcoming booking{upcoming.length === 1 ? "" : "s"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={settings.enabled} onCheckedChange={(v) => patch("enabled", v)} aria-label="Toggle booking link" />
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Save
            </Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line2 bg-ink/[0.04] px-3 py-2.5">
          <Link2 className="h-3.5 w-3.5 flex-none text-gold" />
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-inkmuted">{link}</code>
          <Button size="sm" variant="outline" className="h-7 border-line2" onClick={() => void copyLink()}>
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
          </Button>
          <Button size="sm" variant="outline" className="h-7 border-goldline text-gold hover:bg-goldsoft" onClick={() => navigate(`#/book/${campaignId}`)}>
            <ExternalLink className="h-3 w-3" /> Preview
          </Button>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-inkfaint">
          Put this link in your email signature, outreach follow-ups or LinkedIn. Prospects self-serve a slot — the booking lands here instantly and the lead moves to the meeting stage.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        {/* Availability config */}
        <div className="glass rounded-xl p-5">
          <p className="mono-label">AVAILABILITY</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Meeting length</Label>
              <Select value={String(settings.slotMin)} onValueChange={(v) => patch("slotMin", Number(v))}>
                <SelectTrigger className="border-line2 bg-ink/5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[15, 20, 30, 45, 60].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n} minutes</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Buffer between meetings</Label>
              <Select value={String(settings.bufferMin)} onValueChange={(v) => patch("bufferMin", Number(v))}>
                <SelectTrigger className="border-line2 bg-ink/5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[0, 5, 10, 15, 20].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n === 0 ? "No buffer" : `${n} minutes`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Workday starts</Label>
              <Select value={String(settings.startHour)} onValueChange={(v) => patch("startHour", Number(v))}>
                <SelectTrigger className="border-line2 bg-ink/5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, h) => (
                    <SelectItem key={h} value={String(h)}>{String(h).padStart(2, "0")}:00</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Workday ends</Label>
              <Select value={String(settings.endHour)} onValueChange={(v) => patch("endHour", Number(v))}>
                <SelectTrigger className="border-line2 bg-ink/5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                    <SelectItem key={h} value={String(h)}>{String(h).padStart(2, "0")}:00</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs text-inkfaint">Bookable days</Label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_CHIPS.map((d) => {
                  const active = settings.days.includes(d.v);
                  return (
                    <button
                      key={d.v}
                      type="button"
                      onClick={() => {
                        // Always keep at least one bookable day — deselecting the
                        // last one used to save empty days and silently revert.
                        if (active && settings.days.length === 1) {
                          toast({ title: "Keep at least one day", description: "Your Meeting Link needs at least one bookable day.", variant: "destructive" });
                          return;
                        }
                        patch("days", active ? settings.days.filter((x) => x !== d.v) : [...settings.days, d.v].sort());
                      }}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                        active ? "border-goldline bg-goldsoft text-gold" : "border-line2 bg-transparent text-inkfaint hover:text-inkmuted"
                      )}
                      aria-pressed={active}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-inkfaint">Book ahead</Label>
              <Select value={String(settings.horizonDays)} onValueChange={(v) => patch("horizonDays", Number(v))}>
                <SelectTrigger className="border-line2 bg-ink/5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[7, 14, 21, 30].map((n) => (
                    <SelectItem key={n} value={String(n)}>{n} days</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bk-intro" className="text-xs text-inkfaint">Welcome line on the booking page</Label>
              <Textarea id="bk-intro" className="min-h-[64px] border-line2 bg-ink/5 text-sm" value={settings.intro || ""} onChange={(e) => patch("intro", e.target.value)} maxLength={400} />
            </div>
          </div>
        </div>

        {/* Upcoming bookings */}
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between">
            <p className="mono-label">BOOKED MEETINGS</p>
            <Badge variant="outline" className="border-goldline bg-goldsoft font-mono text-[10px] text-gold">{upcoming.length}</Badge>
          </div>
          <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {upcoming.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line2 px-4 py-8 text-center">
                <Video className="mx-auto h-5 w-5 text-inkfaint" />
                <p className="mt-2 text-xs text-inkmuted">No bookings yet. Share the link — the first booking will appear here in real time.</p>
              </div>
            ) : (
              upcoming.map((b) => (
                <div key={b.id} className="rounded-lg border border-goldline/60 bg-goldsoft/60 p-3.5">
                  <p className="text-sm font-semibold tracking-tight">{b.name}</p>
                  <p className="truncate text-xs text-inkmuted">{b.email}</p>
                  <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-gold">
                    <CalendarCheck className="h-3 w-3" /> {fmtSlot(b.slot)} · {b.durationMin}m
                  </p>
                  {b.notes && <p className="mt-2 line-clamp-2 rounded border border-line bg-ink/[0.03] px-2 py-1.5 text-[11px] italic text-inkmuted">&ldquo;{b.notes}&rdquo;</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button size="sm" className="h-7 text-xs" onClick={() => navigate(`#/app/meeting/${b.id}`)}>
                      <Video className="h-3 w-3" /> Enter room
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 border-line2 text-xs" disabled={busyBooking === b.id} onClick={() => void act(b, "completed")}>
                      Done
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 text-xs text-inkfaint" disabled={busyBooking === b.id} onClick={() => void act(b, "cancelled")}>
                      <CalendarX2 className="h-3 w-3" /> Cancel
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Past bookings */}
      {past.length > 0 && (
        <div className="glass rounded-xl p-5">
          <p className="mono-label">HISTORY</p>
          <div className="mt-3 space-y-2">
            {past.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium tracking-tight">{b.name}</p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-inkfaint">{fmtSlot(b.slot)}</p>
                </div>
                <Badge variant="outline" className={cn("font-mono text-[9px] uppercase tracking-widest", b.status === "completed" ? "border-goldline bg-goldsoft text-gold" : "border-line2 bg-ink/5 text-inkfaint")}>
                  {b.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* How it works */}
      <div className="glass rounded-xl p-5">
        <p className="mono-label">HOW THE LOOP WORKS</p>
        <div className="mt-3 grid gap-3 text-xs leading-relaxed text-inkmuted sm:grid-cols-3">
          <div className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
            <p className="flex items-center gap-1.5 font-medium text-ink"><Link2 className="h-3.5 w-3.5 text-gold" /> 1 · Share the link</p>
            <p className="mt-1.5">Every email sent from the Email tab can include your booking link — or use it anywhere else.</p>
          </div>
          <div className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
            <p className="flex items-center gap-1.5 font-medium text-ink"><CalendarCheck className="h-3.5 w-3.5 text-gold" /> 2 · Prospect books</p>
            <p className="mt-1.5">They pick a slot on your page. The lead is attached (or created) and flips to the meeting stage automatically.</p>
          </div>
          <div className="rounded-lg border border-line bg-ink/[0.02] p-3.5">
            <p className="flex items-center gap-1.5 font-medium text-ink"><Timer className="h-3.5 w-3.5 text-gold" /> 3 · Meet in-tool</p>
            <p className="mt-1.5">Enter the Meridian meeting room with the research brief open and the AI notetaker capturing everything.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
