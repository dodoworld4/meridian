import { z } from "zod";
import { buyerInput, outcomes, rejectionReasons } from "@/lib/campaign-intelligence";
import { hasSpecialPasswordCharacter } from "@/lib/password-policy";
import { hasAnyFilter } from "@/lib/filters";

/* ------------------------------------------------------------------ */
/* Shared primitives                                                   */
/* ------------------------------------------------------------------ */

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Email is required.")
  .max(200, "Email is too long.")
  .email("Please enter a valid email address.")
  .transform((v) => v.toLowerCase());

/** Password policy applies to new passwords only. */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(200, "Password is too long.")
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), {
    message: "Password must include at least one letter and one number.",
  })
  .refine(hasSpecialPasswordCharacter, "Password must include at least one special character.");

/** Legacy minimum — used only to verify existing passwords. */
export const currentPasswordSchema = z.string().min(1, "Current password is required.").max(200);

const trimmed = (max: number) => z.string().trim().max(max);

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export const loginSchema = z.object({
  email: emailSchema,
  password: currentPasswordSchema,
});

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: trimmed(80).optional(),
  company: trimmed(120).optional(),
});

export const changePasswordSchema = z.object({
  /** Demo accounts have no known current password — they may omit this field. */
  currentPassword: currentPasswordSchema.optional(),
  newPassword: passwordSchema,
});

export const profileSchema = z.object({
  name: trimmed(80).optional(),
  company: trimmed(120).optional(),
  /* NOTE: plan changes are NOT accepted here — upgrades go through /api/billing/checkout. */
});

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

export const checkoutSchema = z.object({
  plan: z.literal("pro", { message: "Choose the Meridian plan." }),
  cycle: z.literal("monthly").default("monthly"),
  /** Sandbox checkout fields — validated for shape only, never charged. */
  cardName: trimmed(120).optional(),
  cardLast4: z.string().trim().regex(/^\d{4}$/, "Enter a valid card number.").optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const integrationKeysSchema = z
  .object({
    apolloKey: z.string().trim().max(200).optional(),
    lushaKey: z.string().trim().max(200).optional(),
  })
  .refine((v) => v.apolloKey !== undefined || v.lushaKey !== undefined, {
    message: "No keys provided.",
  });

/* ------------------------------------------------------------------ */
/* Campaigns                                                           */
/* ------------------------------------------------------------------ */

const filterList = z.array(z.string().trim().min(1).max(110)).max(14, "Too many values selected (max 14).");

export const campaignFiltersSchema = z
  .object({
    industries: filterList.optional(),
    seniorities: filterList.optional(),
    personas: filterList.optional(),
    geographies: filterList.optional(),
  })
  .default({});

export type CampaignFiltersInput = z.infer<typeof campaignFiltersSchema>;

/**
 * Campaign creation: structured dropdown filters are the primary input;
 * the free-text brief is optional extra context. Require at least one
 * filter selection OR a meaningful brief so the AI always has something.
 */
export const campaignCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Campaign name is required.").max(120, "Name is too long."),
    brief: z
      .string()
      .trim()
      .max(8000, "Brief is too long (max 8000 characters).")
      .optional()
      .default(""),
    filters: campaignFiltersSchema,
    buyerIcp: buyerInput.optional(),
  })
  .refine((v) => !!v.buyerIcp || hasAnyFilter(v.filters) || v.brief.length >= 40, {
    message:
      "Pick at least one targeting filter (industry, seniority, persona or geography), or describe your business in a few sentences.",
  });

export const campaignUpdateSchema = z
  .object({
    name: trimmed(120).optional(),
    brief: trimmed(8000).optional(),
    filters: campaignFiltersSchema.optional(),
    buyerIcp: buyerInput.optional(),
    status: z.enum(["draft", "analyzing", "active", "archived"]).optional(),
  })
  /* An explicitly-sent name must be non-empty (absent name = no rename). */
  .refine((v) => v.name === undefined || v.name.trim().length > 0, {
    message: "Campaign name cannot be empty.",
  })
  /* A patch must change something — otherwise it is a client bug. */
  .refine((v) => v.name !== undefined || v.brief !== undefined || v.filters !== undefined || v.status !== undefined || v.buyerIcp !== undefined, {
    message: "Nothing to update.",
  });

export const sourceCountSchema = z.object({
  researchAfter: z.boolean().optional(),
  count: z.number().int().min(1).max(250).optional(),
  offset: z.number().int().min(0).max(250).optional(),
});

/* ------------------------------------------------------------------ */
/* Import                                                              */
/* ------------------------------------------------------------------ */

const importRowSchema = z.object({
  name: z.string().trim().max(120).optional(),
  company: z.string().trim().max(160).optional(),
  title: z.string().trim().max(160).optional(),
  email: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(60).optional(),
  location: z.string().trim().max(120).optional(),
  industry: z.string().trim().max(120).optional(),
  companySize: z.string().trim().max(60).optional(),
  website: z.string().trim().max(200).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
});

export const importSchema = z.object({
  rows: z.array(importRowSchema).min(1, "No rows found in the file. Make sure it contains Prospect Name and Company Name.").max(10_000, "Too many rows in one import (max 10,000)."),
});

/* ------------------------------------------------------------------ */
/* Bulk ops                                                            */
/* ------------------------------------------------------------------ */

export const bulkSchema = z.object({
  action: z.enum(["status", "delete", "research"]),
  ids: z.array(z.string().min(1).max(64)).min(1, "Select at least one lead.").max(500),
  status: z.enum(["new", "contacted", "qualified", "archived"]).optional(),
});

/* ------------------------------------------------------------------ */
/* Prospect                                                            */
/* ------------------------------------------------------------------ */

export const prospectUpdateSchema = z.object({
  email: z.union([z.string().trim().max(160).email(), z.literal("")]).optional(),
  phone: z.string().trim().max(60).optional(),
  status: z.enum(["new", "researching", "researched", "contacted", "qualified", "archived"]).optional(),
  notes: z.string().max(4000, "Notes are too long (max 4000 characters).").optional(),
  watched: z.boolean().optional(),
  callNote: z.string().max(2000).optional(),
  callResult: z.enum(["connected", "no_answer", "voicemail", "follow_up"]).optional(),
  followUpAt: z.string().datetime().nullable().optional(),
  outcome: z.enum(outcomes).nullable().optional(),
  outcomeReason: z.enum(rejectionReasons).nullable().optional(),
}).refine((value) => value.outcomeReason == null || value.outcome === "not_a_fit", {
  message: "A rejection reason requires a Not a fit outcome.",
});

/* ------------------------------------------------------------------ */
/* Outreach + replies                                                  */
/* ------------------------------------------------------------------ */

export const outreachGenerateSchema = z.object({
  prospectIds: z.array(z.string().min(1).max(64)).max(50).optional(),
  reuseBrief: z.boolean().optional(),
});

export const outreachPatchSchema = z.object({
  action: z.enum(["edit", "approve", "send", "nurture", "archive"]),
  subject: z.string().trim().min(1, "Subject cannot be empty.").max(200).optional(),
  body: z.string().trim().min(1, "Body cannot be empty.").max(8000).optional(),
});

export const outreachActionSchema = z.object({
  action: z.enum(["offer_slots", "book_meeting", "nurture"]),
});

/* ------------------------------------------------------------------ */
/* Meetings                                                            */
/* ------------------------------------------------------------------ */

export const meetingCreateSchema = z.object({
  prospectId: z.string().min(1, "Pick a prospect for this meeting.").max(64),
  transcript: z
    .string()
    .trim()
    .min(40, "Paste at least a few sentences of notes or transcript (40+ characters).")
    .max(20000, "Transcript is too long (max 20,000 characters)."),
});

/* ------------------------------------------------------------------ */
/* Meeting Link / bookings                                             */
/* ------------------------------------------------------------------ */

export const bookingSettingsSchema = z
  .object({
    enabled: z.boolean(),
    slotMin: z.number().int().refine((v) => [15, 20, 30, 45, 60].includes(v), "Slot length must be 15-60 minutes."),
    bufferMin: z.number().int().min(0).max(30).optional(),
    startHour: z.number().int().min(0).max(23).optional(),
    endHour: z.number().int().min(1).max(24).optional(),
    /* JS weekday indexes, 0 = Sunday ... 6 = Saturday — at least one day
       must stay bookable, otherwise the Meeting Link goes dark silently. */
    days: z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one day.").max(7).optional(),
    horizonDays: z.number().int().min(3).max(30).optional(),
    intro: trimmed(400).optional(),
  })
  .refine((v) => (v.endHour ?? 17) > (v.startHour ?? 9), {
    message: "End hour must be after the start hour.",
  });

/** Public (prospect-facing) booking request — no session. */
export const publicBookingSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: emailSchema,
  slot: z.string().min(10, "Pick a time slot.").max(40),
  notes: trimmed(500).optional(),
});

export const bookingPatchSchema = z.object({
  status: z.enum(["scheduled", "completed", "cancelled"]),
});

/* ------------------------------------------------------------------ */
/* Waitlist (public)                                                   */
/* ------------------------------------------------------------------ */

const websiteSchema = z
  .string()
  .trim()
  .min(3, "Company website is required.")
  .max(200, "Website is too long.")
  .transform((v) => (/^https?:\/\//i.test(v) ? v : `https://${v}`));

export const waitlistSchema = z.object({
  firstName: z.string().trim().min(2, "First name is required.").max(80),
  lastName: z.string().trim().min(2, "Last name is required.").max(80),
  email: emailSchema,
  company: z.string().trim().min(1, "Company is required.").max(160),
  jobTitle: z.string().trim().min(1, "Job title is required.").max(160),
  website: websiteSchema,
  salesTeamSize: trimmed(60).optional(),
  pipelineSource: trimmed(60).optional(),
  aiPriority: trimmed(60).optional(),
  meetingsTarget: trimmed(60).optional(),
  notes: trimmed(2000).optional(),
  timeSinks: z.array(trimmed(80)).max(12).optional(),
  /** Honeypot — must stay empty; humans never see this field. */
  verifyHp: z.string().max(200).optional(),
  utm: trimmed(500).optional(),
});

export const waitlistPatchSchema = z.object({
  status: z.enum(["new", "contacted", "archived"]),
});

/* ------------------------------------------------------------------ */
/* Helper                                                              */
/* ------------------------------------------------------------------ */

/** Parse a JSON body against a schema; returns a user-facing error string on failure. */
export async function parseBody<T extends z.ZodTypeAny>(
  req: Request,
  schema: T
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; error: string }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, error: "Invalid request body." };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    return { ok: false, error: first?.message || "Invalid request." };
  }
  return { ok: true, data: result.data };
}
