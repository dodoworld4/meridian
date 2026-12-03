/* ------------------------------------------------------------------ */
/* Meeting Link — availability engine                                  */
/* ------------------------------------------------------------------ */

export interface BookingSettings {
  enabled: boolean;
  /** Minutes per meeting slot. */
  slotMin: number;
  /** Buffer between consecutive meetings. */
  bufferMin: number;
  /** Working window (server-relative hours). */
  startHour: number;
  endHour: number;
  /** Bookable weekdays, JS convention 0 = Sunday ... 6 = Saturday. */
  days: number[];
  /** How many days ahead prospects can book. */
  horizonDays: number;
  /** Short welcome line shown on the public booking page. */
  intro?: string;
}

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  enabled: true,
  slotMin: 30,
  bufferMin: 10,
  startHour: 9,
  endHour: 17,
  days: [1, 2, 3, 4, 5],
  horizonDays: 14,
  intro: "Pick a slot that works for you — I'll bring the research and a clear agenda.",
};

export function parseBookingSettings(json: string | null | undefined): BookingSettings {
  if (!json) return { ...DEFAULT_BOOKING_SETTINGS };
  try {
    const raw = JSON.parse(json) as Partial<BookingSettings>;
    return {
      enabled: raw.enabled !== false,
      slotMin: [15, 20, 30, 45, 60].includes(Number(raw.slotMin)) ? Number(raw.slotMin) : 30,
      bufferMin: Math.min(Math.max(Number(raw.bufferMin) || 0, 0), 30),
      startHour: Math.min(Math.max(Number(raw.startHour ?? 9), 0), 23),
      endHour: Math.min(Math.max(Number(raw.endHour ?? 17), 1), 24),
      days: Array.isArray(raw.days) && raw.days.length > 0 ? raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [1, 2, 3, 4, 5],
      horizonDays: Math.min(Math.max(Number(raw.horizonDays) || 14, 3), 30),
      intro: typeof raw.intro === "string" ? raw.intro.slice(0, 400) : DEFAULT_BOOKING_SETTINGS.intro,
    };
  } catch {
    return { ...DEFAULT_BOOKING_SETTINGS };
  }
}

export interface DaySlots {
  /** YYYY-MM-DD */
  date: string;
  /** ISO datetime strings, one per open slot. */
  slots: string[];
}

/**
 * Compute open slots for the coming `settings.horizonDays` days.
 * `taken` = ISO datetimes already booked (status scheduled/completed).
 * Past slots and slots inside the buffer window of a taken slot are removed.
 */
export function computeOpenSlots(settings: BookingSettings, taken: string[]): DaySlots[] {
  const now = Date.now();
  const takenSet = new Set<string>();
  const busy: number[] = [];
  for (const t of taken) {
    const ms = Date.parse(t);
    if (Number.isNaN(ms)) continue;
    busy.push(ms);
    takenSet.add(new Date(ms).toISOString());
  }

  const out: DaySlots[] = [];
  const slotMs = settings.slotMin * 60_000;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  for (let dayOffset = 0; dayOffset < settings.horizonDays; dayOffset++) {
    /* Build each day via the calendar constructor instead of adding 24h
       millisecond blocks — across a DST boundary a 24h step shifts the
       weekday (day.getDay()) and can mislabel the date key. */
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + dayOffset);
    if (!settings.days.includes(day.getDay())) continue;

    const slots: string[] = [];
    for (let h = settings.startHour; h < settings.endHour; h++) {
      for (let m = 0; m < 60; m += settings.slotMin) {
        const slotDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
        const slotStart = slotDate.getTime();
        const slotEnd = slotStart + slotMs;
        if (slotStart < now + 60 * 60_000) continue; // at least 1h in the future
        const clash = busy.some((b) => b < slotEnd + settings.bufferMin * 60_000 && b + slotMs + settings.bufferMin * 60_000 > slotStart);
        if (clash) continue;
        slots.push(slotDate.toISOString());
      }
    }
    if (slots.length > 0) {
      out.push({ date: `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`, slots });
    }
  }
  return out;
}

/** True when `slotISO` is one of the currently open slots. */
export function slotIsOpen(settings: BookingSettings, taken: string[], slotISO: string): boolean {
  const ms = Date.parse(slotISO);
  if (Number.isNaN(ms)) return false;
  for (const day of computeOpenSlots(settings, taken)) {
    if (day.slots.includes(new Date(ms).toISOString())) return true;
  }
  return false;
}
