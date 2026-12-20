"use client";

import Papa from "papaparse";
export { parseLeadFile, parseLeadText, rowsToImport, type ParsedFile } from "./lead-import";
import type { IcpAnalysis, ResearchBrief } from "@/lib/types";
import type { CampaignFilters } from "@/lib/filters";

/* ---------------- DTOs ---------------- */

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  plan: string;
  accountRole?: string;
  hasApollo: boolean;
  hasLusha: boolean;
  isDemo: boolean;
  isOwner?: boolean;
  lastLoginAt: string | null;
}

export type ProspectPatch = Partial<{ status: string; notes: string; watched: boolean; email: string; phone: string }>;

export interface ProspectDto {
  id: string;
  campaignId: string;
  name: string;
  ownerId?: string | null;
  ownerName?: string | null;
  lockedById?: string | null;
  lockedByName?: string | null;
  lockedAt?: string | null;
  title: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  industry: string | null;
  companySize: string | null;
  website: string | null;
  linkedinUrl: string | null;
  score: number;
  tier: string;
  source: string;
  status: string;
  briefJson: string | null;
  sourceUrl?: string | null;
  evidence?: string | null;
  notes: string | null;
  watchedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignDto {
  previewEvidenceJson?: string | null;
  id: string;
  name: string;
  brief: string;
  status: string;
  filters: CampaignFilters | null;
  icpJson: string | null;
  sourceMix: string | null;
  bookingJson: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignSummaryDto extends CampaignDto {
  prospectCount: number;
  hot: number;
  warm: number;
  cold: number;
  researched: number;
  contacted: number;
  avgScore: number;
  hasIcp: boolean;
}

export interface StatsDto {
  researchRunsThisMonth: number;
  webProspectsThisMonth: number;
  campaigns: number;
  campaignLimit: number;
  prospects: number;
  monthlyLimit: number;
  researched: number;
  hot: number;
  warm: number;
  cold: number;
  contacted: number;
  qualified: number;
  meetings: number;
  avgScore: number;
  bySource: { ai: number; csv: number; apollo: number; lusha: number; inbound: number; manual: number };
  funnel: { stage: string; value: number }[];
  scoreDistribution: { bucket: string; label: string; count: number }[];
  weekly: { day: string; count: number }[];
}

export interface AuditLogDto {
  id: string;
  action: string;
  detail: string | null;
  ip: string | null;
  createdAt: string;
}

export interface ActivityEventDto {
  id: string;
  type: string;
  message: string | null;
  createdAt: string;
}

export interface PlanDto {
  monthlyWebProspects?: number;
  id: string;
  name: string;
  price: number;
  aiLeadsPerCampaign: number;
  csvLeadsPerCampaign: number;
  monthlyLeads: number;
  campaigns: number;
  integrations: boolean;
  seats: number;
  features: string[];
}

export interface PaymentDto {
  id: string;
  plan: string;
  cycle: string;
  amount: number;
  status: string;
  provider: string;
  reference: string;
  createdAt: string;
}

export type BillingCycle = "monthly" | "annual";

export interface OutreachProspectDto {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  score: number;
  tier: string;
  status: string;
}

export interface OutreachDto {
  id: string;
  campaignId: string;
  prospectId: string;
  subject: string;
  body: string;
  sequenceStep: number;
  scheduledFor: string | null;
  status: string;
  sentAt: string | null;
  replyText: string | null;
  replyIntent: string | null;
  createdAt: string;
  updatedAt: string;
  prospect: OutreachProspectDto;
}

export interface MeetingDto {
  id: string;
  campaignId: string;
  prospectId: string;
  transcript: string;
  summaryJson: string;
  createdAt: string;
  updatedAt: string;
  prospect: OutreachProspectDto;
}

export interface MeetingSummaryDto {
  summary: string;
  painPoints: string[];
  objections: string[];
  nextSteps: string[];
  actionItems: { text: string; owner?: string }[];
  sentiment: string;
}

export interface CommandCenterDto {
  totals: {
    campaigns: number;
    prospects: number;
    researched: number;
    hot: number;
    meetings: number;
    replies: number;
    outreach: Record<string, number>;
    repliesByIntent: Record<string, number>;
  };
  pipeline: { value: number; label: string; basis: string };
  segments: { industry: string; total: number; researched: number; conversion: number }[];
  recommendation: { headline: string; body: string };
  memory: {
    painPoints: string[];
    objections: string[];
    nextSteps: string[];
    resonate: string[];
    stalling: string[];
    meetingCount: number;
  };
}

export interface MemoryEntryDto {
  id: string;
  campaignId: string | null;
  kind: string;
  title: string;
  body: string;
  source: string;
  confidence: number;
  timesUsed: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryInboxDto {
  entries: MemoryEntryDto[];
  counts: { total: number; objection: number; opener: number; pattern: number; insight: number; archived: number };
}

export interface SignalProspectDto {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  score: number;
  tier: string;
  status: string;
}

export interface SignalDto {
  id: string;
  campaignId: string;
  prospectId: string;
  type: string;
  headline: string;
  detail: string;
  severity: string;
  detectedAt: string;
  prospect: SignalProspectDto;
}

export interface SignalsDto {
  signals: SignalDto[];
  lastRefreshAt: string | null;
  counts: Record<string, number>;
  watched: number;
}

export interface TeamInviteDto {
  id: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  createdAt: string;
}

export interface TeamDto {
  invites: TeamInviteDto[];
  seats: { included: number; used: number; available: number; planName: string; ownerEmail: string };
}

export interface TeamDashboardRep {
  id: string;
  name: string;
  email: string;
  role: string;
  assigned: number;
  worked: number;
  calls: number;
  emails: number;
  replies: number;
  meetings: number;
  notFit: number;
  leadToCall: number | null;
  callToReply: number | null;
  replyToMeeting: number | null;
}

export interface TeamDashboardDto {
  window: { label: string; from: string; to: string };
  team: TeamDashboardRep & { unassigned: number };
  reps: TeamDashboardRep[];
  timeseries: { date: string; calls: number; emails: number }[];
  outcomes: { status: string; label: string; count: number }[];
  campaignsPerformance: { campaignId: string; name: string; leads: number; assigned: number; calls: number; replies: number; meetings: number; notFit: number }[];
  unassigned: number;
  members: { id: string; name: string | null; email: string; accountRole: string }[];
  campaigns: { id: string; name: string }[];
}

export interface RepDetailDto {
  rep: { id: string; name: string | null; email: string; accountRole: string; lastLoginAt: string | null };
  metrics: TeamDashboardRep | null;
  window: { label: string; from: string; to: string };
  leads: { id: string; name: string; title: string | null; company: string | null; status: string; score: number; tier: string; lockedByName?: string | null; campaign: { id: string; name: string } }[];
  activity: { id: string; type: string; message: string | null; createdAt: string; prospect: { name: string; company: string | null } }[];
}

export interface LockStateDto {
  locked: boolean;
  mine: boolean;
  lockedById: string | null;
  lockedByName: string | null;
  lockedAt: string | null;
}

export interface DeliveryLogDto {
  at: string;
  ok: boolean;
  event: string;
  message: string;
}

export interface DeveloperDto {
  apiKeyPrefix: string | null;
  keyCreatedAt: string | null;
  webhookUrl: string | null;
  webhookSecretMasked: string | null;
  lastTestAt: string | null;
  lastTestStatus: string | null;
  deliveries: DeliveryLogDto[];
}

export interface CrmSyncDto {
  provider: string;
  connected: boolean;
  autoSync: boolean;
  syncedCount: number;
  lastSyncAt: string | null;
  log: DeliveryLogDto[];
}

export interface CrmDto {
  syncs: CrmSyncDto[];
}

export interface DnsRecordDto {
  type: string;
  host: string;
  value: string;
}

export interface DeliverabilityDto {
  domain: string | null;
  spfVerified: boolean;
  dkimVerified: boolean;
  dmarcVerified: boolean;
  warmupStartedAt: string | null;
  records: DnsRecordDto[];
  lastCheck: string | null;
}

export interface WaitlistLeadDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  jobTitle: string;
  website: string;
  salesTeamSize: string | null;
  pipelineSource: string | null;
  aiPriority: string | null;
  meetingsTarget: string | null;
  notes: string | null;
  timeSinks: string | null;
  status: string;
  createdAt: string;
}

export interface WaitlistInboxDto {
  leads: WaitlistLeadDto[];
  counts: { total: number; new: number; contacted: number; archived: number };
}

export interface WaitlistSubmitPayload {
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  jobTitle: string;
  website: string;
  salesTeamSize?: string;
  pipelineSource?: string;
  aiPriority?: string;
  meetingsTarget?: string;
  notes?: string;
  timeSinks?: string[];
  verifyHp?: string;
  utm?: string;
}

export interface BookingSettingsDto {
  enabled: boolean;
  slotMin: number;
  bufferMin: number;
  startHour: number;
  endHour: number;
  days: number[];
  horizonDays: number;
  intro?: string;
}

export interface BookingProspectDto {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  score: number;
  tier: string;
  status: string;
}

export interface BookingDto {
  id: string;
  campaignId: string;
  prospectId: string | null;
  name: string;
  email: string;
  slot: string;
  durationMin: number;
  notes: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  prospect?: BookingProspectDto | null;
}

export interface BookingPageDto {
  campaign: { id: string; name: string };
  host: string;
  company: string;
  intro: string;
  slotMin: number;
  days: { date: string; slots: string[] }[];
}

export interface ImportRow {
  name?: string;
  company?: string;
  title?: string;
  email?: string;
  phone?: string;
  location?: string;
  industry?: string;
  companySize?: string;
  website?: string;
  linkedinUrl?: string;
}

/* ---------------- fetch helpers ---------------- */

async function downloadBlob(url: string, fallbackName: string): Promise<{ ok: boolean }> {
  const res = await fetch(url);
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* not json */
    }
    throw new Error(message);
  }
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  const blob = await res.blob();
  const url2 = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url2;
  a.download = match?.[1] || fallbackName;
  a.click();
  URL.revokeObjectURL(url2);
  return { ok: true };
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }
  if (!res.ok) {
    const message = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

type ImportResult = {
  inserted: number;
  insertedIds: string[];
  duplicates: number;
  skipped: number;
  truncated: number;
  errors: string[];
  teamDuplicates?: { name: string; ownerName: string | null; campaignName: string }[];
  teamDuplicatesCount?: number;
};

type SourceResult = { prospects: ProspectDto[]; found: number; requested: number; planLimit: number; teamSkippedCount?: number; teamSkipped?: { name: string; ownerName: string | null }[] };

type SyncResult = { inserted: number; provider: string; found: number; warning?: string; teamSkippedCount?: number; teamSkipped?: { name: string; ownerName: string | null }[] };

export function describeTeamDuplicates(hits: { name: string; ownerName: string | null }[]): string {
  if (!hits.length) return "";
  const owners = [...new Set(hits.map((h) => h.ownerName || "another rep"))];
  const ownerPart = owners.length === 1 ? `owned by ${owners[0]}` : `owned by ${owners.slice(0, 3).join(", ")}${owners.length > 3 ? "…" : ""}`;
  return `${hits.length} lead${hits.length === 1 ? "" : "s"} skipped — already in the team pool, ${ownerPart}`;
}

async function importLeadRows(id: string, rows: ImportRow[], onProgress?: (done: number, total: number) => void): Promise<ImportResult> {
  const result: ImportResult = { inserted: 0, insertedIds: [], duplicates: 0, skipped: 0, truncated: 0, errors: [] };
  for (let offset = 0; offset < rows.length; offset += 500) {
    const batch = rows.slice(offset, offset + 500);
    try {
      const part = await request<ImportResult>(`/api/campaigns/${id}/import`, {
        method: "POST", body: JSON.stringify({ rows: batch }),
      });
      result.inserted += part.inserted;
      result.insertedIds.push(...(part.insertedIds ?? []));
      result.duplicates += part.duplicates;
      result.skipped += part.skipped;
      result.truncated += part.truncated;
      result.errors.push(...part.errors.slice(0, Math.max(0, 5 - result.errors.length)));
      result.teamDuplicatesCount = (result.teamDuplicatesCount ?? 0) + (part.teamDuplicatesCount ?? 0);
      if (part.teamDuplicates?.length) result.teamDuplicates = [...(result.teamDuplicates ?? []), ...part.teamDuplicates].slice(0, 5);
    } catch (err) {
      throw new Error(`${result.inserted} leads saved before the import stopped. Retry the file to resume; existing leads will be skipped. ${err instanceof Error ? err.message : ""}`);
    }
    onProgress?.(offset + batch.length, rows.length);
  }
  return result;
}

export const api = {
  me: () => request<{ user: UserDto | null }>("/api/auth/me"),
  login: (email: string, password: string) =>
    request<{ user: UserDto }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  signup: (payload: { email: string; password: string; name?: string; company?: string }) =>
    request<{ user: UserDto }>("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: JSON.stringify({}) }),
  updateProfile: (patch: { name?: string; company?: string }) =>
    request<{ user: UserDto }>("/api/auth/profile", { method: "PATCH", body: JSON.stringify(patch) }),

  /* -------- billing (sandbox checkout) -------- */
  checkout: (plan: "pro" | "scale", cycle: BillingCycle, card?: { cardName?: string; cardLast4?: string }) =>
    request<{ user: UserDto; payment: PaymentDto }>("/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan, cycle, ...card }),
    }),
  cancelPlan: () =>
    request<{ user: UserDto }>("/api/billing/cancel", { method: "POST", body: JSON.stringify({}) }),
  getPayments: () => request<{ plan: PlanDto; payments: PaymentDto[] }>("/api/billing/payments"),
  changePassword: (currentPassword: string | undefined, newPassword: string) =>
    request<{ user: UserDto; message: string }>("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify(currentPassword ? { currentPassword, newPassword } : { newPassword }),
    }),
  logoutAll: () => request<{ ok: boolean; message: string }>("/api/auth/logout-all", { method: "POST", body: JSON.stringify({}) }),
  getAudit: (limit = 50) => request<{ logs: AuditLogDto[] }>(`/api/audit?limit=${limit}`),

  listCampaigns: () => request<{ campaigns: CampaignSummaryDto[] }>("/api/campaigns"),
  getCampaign: (id: string) => request<{ campaign: CampaignDto; prospects: ProspectDto[] }>(`/api/campaigns/${id}`),
  createCampaign: (name: string, brief: string, filters?: CampaignFilters) =>
    request<{ campaign: CampaignDto }>("/api/campaigns", {
      method: "POST",
      body: JSON.stringify({ name, brief, filters: filters ?? {} }),
    }),
  updateCampaign: (id: string, patch: Partial<{ name: string; brief: string; status: string; filters: CampaignFilters }>) =>
    request<{ campaign: CampaignDto }>(`/api/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteCampaign: (id: string) => request<{ ok: boolean }>(`/api/campaigns/${id}`, { method: "DELETE" }),

  analyzeCampaign: (id: string) =>
    request<{ campaign: CampaignDto; icp: IcpAnalysis }>(`/api/campaigns/${id}/analyze`, { method: "POST", body: JSON.stringify({}) }),
  parseBrief: (text: string) =>
    request<{ filters: CampaignFilters; suggestedName: string | null; understood: string | null }>(
      "/api/campaigns/parse-brief",
      { method: "POST", body: JSON.stringify({ text }) }
    ),
  sourceLeads: (id: string, count: number) =>
    request<SourceResult>(`/api/campaigns/${id}/source`, {
      method: "POST",
      body: JSON.stringify({ count }),
    }),
  importRows: importLeadRows,
  researchBatch: (id: string, prospectIds?: string[]) =>
    request<{ researched: number; results: { id: string; name: string; score: number; tier: string; ok: boolean; error?: string }[]; remaining: number }>(
      `/api/campaigns/${id}/research-batch`,
      { method: "POST", body: JSON.stringify(prospectIds ? { prospectIds } : {}) }
    ),
  syncIntegration: (id: string, provider: "apollo" | "lusha", count: number, activeHiring = false) =>
    request<SyncResult>(`/api/campaigns/${id}/integrations-sync`, {
      method: "POST",
      body: JSON.stringify({ provider, count, activeHiring }),
    }),

  updateProspect: (id: string, patch: ProspectPatch) =>
    request<{ prospect: ProspectDto }>(`/api/prospects/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteProspect: (id: string) => request<{ ok: boolean }>(`/api/prospects/${id}`, { method: "DELETE" }),
  getProspect: (id: string) => request<{ prospect: ProspectDto; activity: ActivityEventDto[] }>(`/api/prospects/${id}`),
  bulkProspects: (campaignId: string, action: "status" | "delete" | "research", ids: string[], status?: string) =>
    request<{ affected: number; action: string }>(`/api/campaigns/${campaignId}/bulk`, {
      method: "POST",
      body: JSON.stringify({ action, ids, status }),
    }),
  exportCampaignCsvServer: async (campaignId: string) => {
    const res = await fetch(`/api/campaigns/${campaignId}/export`);
    if (!res.ok) {
      let message = `Export failed (${res.status})`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        /* not json */
      }
      throw new Error(message);
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="?([^";]+)"?/);
    const filename = match?.[1] || `meridian-export-${Date.now()}.csv`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return { ok: true };
  },
  researchProspect: (id: string) =>
    request<{ prospect: ProspectDto; brief: ResearchBrief }>(`/api/prospects/${id}/research`, { method: "POST", body: JSON.stringify({}) }),
  importApolloPhone: (id: string) =>
    request<{ status: "pending" | "unavailable" | "saved"; phone?: string }>(`/api/prospects/${id}/apollo-phone`, { method: "POST", body: "{}" }),

  getIntegrations: () =>
    request<{ integrations: { apollo: { connected: boolean; keyMasked: string | null }; lusha: { connected: boolean; keyMasked: string | null } }; user: UserDto }>(
      "/api/integrations"
    ),
  saveIntegrations: (keys: { apolloKey?: string; lushaKey?: string }) =>
    request<{ integrations: { apollo: { connected: boolean; keyMasked: string | null }; lusha: { connected: boolean; keyMasked: string | null } }; user: UserDto }>(
      "/api/integrations",
      { method: "PUT", body: JSON.stringify(keys) }
    ),

  getStats: () => request<{ stats: StatsDto; plan: PlanDto }>("/api/stats"),

  /* -------- post-research layer -------- */
  listOutreach: (campaignId: string) => request<{ outreach: OutreachDto[] }>(`/api/campaigns/${campaignId}/outreach`),
  generateOutreach: (campaignId: string, prospectIds?: string[], reuseBrief = false) =>
    request<{ created: number; outreach: OutreachDto[] }>(`/api/campaigns/${campaignId}/outreach`, {
      method: "POST",
      body: JSON.stringify({ prospectIds, reuseBrief }),
    }),
  patchOutreach: (
    id: string,
    action: "edit" | "approve" | "send" | "nurture" | "archive",
    patch?: { subject?: string; body?: string }
  ) => request<{ outreach: OutreachDto }>(`/api/outreach/${id}`, { method: "PATCH", body: JSON.stringify({ action, ...patch }) }),
  deleteOutreach: (id: string) => request<{ ok: boolean }>(`/api/outreach/${id}`, { method: "DELETE" }),
  outreachReplyAction: (id: string, action: "offer_slots" | "book_meeting" | "nurture") =>
    request<{ ok: boolean; action: string; followUp?: { id: string; subject: string; sequenceStep: number; status: string } }>(
      `/api/outreach/${id}/action`,
      { method: "POST", body: JSON.stringify({ action }) }
    ),
  seedReplies: (campaignId: string, count?: number) =>
    request<{ created: number; outreach: OutreachDto[] }>(`/api/campaigns/${campaignId}/replies/seed`, {
      method: "POST",
      body: JSON.stringify(count ? { count } : {}),
    }),
  listMeetings: (campaignId: string) => request<{ meetings: MeetingDto[] }>(`/api/campaigns/${campaignId}/meetings`),
  logMeeting: (campaignId: string, prospectId: string, transcript: string) =>
    request<{ meeting: MeetingDto }>(`/api/campaigns/${campaignId}/meetings`, {
      method: "POST",
      body: JSON.stringify({ prospectId, transcript }),
    }),
  getCommandCenter: () => request<CommandCenterDto>("/api/command-center"),
  getCommandSummary: () => request<Omit<CommandCenterDto, "recommendation">>("/api/command-center?view=summary"),
  getCommandRecommendation: () => request<{ recommendation: CommandCenterDto["recommendation"] }>("/api/command-center?view=recommendation"),

  /* -------- meeting link / bookings -------- */
  getBookingPage: (campaignId: string) =>
    request<BookingPageDto>(`/api/book/${campaignId}`, { headers: { "Cache-Control": "no-store" } }),
  submitBooking: (campaignId: string, payload: { name: string; email: string; slot: string; notes?: string }) =>
    request<{ ok: boolean; booking: { id: string; slot: string; durationMin: number } }>(`/api/book/${campaignId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getCampaignBooking: (campaignId: string) =>
    request<{ settings: BookingSettingsDto; bookings: BookingDto[] }>(`/api/campaigns/${campaignId}/booking`),
  saveBookingSettings: (campaignId: string, settings: BookingSettingsDto) =>
    request<{ settings: BookingSettingsDto }>(`/api/campaigns/${campaignId}/booking`, {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
  patchBooking: (id: string, status: "scheduled" | "completed" | "cancelled") =>
    request<{ booking: BookingDto }>(`/api/bookings/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  getBooking: (id: string) => request<{ booking: BookingDto & { campaign: { id: string; name: string; brief: string } } }>(`/api/bookings/${id}`),

  /* -------- sales memory -------- */
  listMemory: () => request<MemoryInboxDto>("/api/memory"),
  createMemory: (kind: string, title: string, body: string) =>
    request<{ entry: MemoryEntryDto }>("/api/memory", { method: "POST", body: JSON.stringify({ action: "create", kind, title, body }) }),
  extractMemory: () =>
    request<{ created: number; entries: MemoryEntryDto[] }>("/api/memory", { method: "POST", body: JSON.stringify({ action: "extract" }) }),
  patchMemory: (id: string, patch: { archived?: boolean; used?: boolean }) =>
    request<{ entry: MemoryEntryDto }>(`/api/memory/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteMemory: (id: string) => request<{ ok: boolean }>(`/api/memory/${id}`, { method: "DELETE" }),

  /* -------- buying signals -------- */
  getSignals: (campaignId: string) => request<SignalsDto>(`/api/campaigns/${campaignId}/signals`),
  refreshSignals: (campaignId: string) =>
    request<SignalsDto & { added: number }>(`/api/campaigns/${campaignId}/signals`, {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /* -------- team seats -------- */
  getTeam: () => request<TeamDto>("/api/team"),
  inviteMember: (email: string, role: "admin" | "member", name?: string) =>
    request<{ invite: TeamInviteDto; seats: TeamDto["seats"] }>("/api/team", {
      method: "POST",
      body: JSON.stringify({ email, role, name }),
    }),
  patchTeamMember: (id: string, patch: { status?: "pending" | "accepted" | "revoked"; role?: "admin" | "member" }) =>
    request<{ invite: TeamInviteDto; seats: TeamDto["seats"] }>(`/api/team/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  removeTeamMember: (id: string) => request<{ ok: boolean; seats: TeamDto["seats"] }>(`/api/team/${id}`, { method: "DELETE" }),

  /* -------- developer platform -------- */
  getDeveloper: () => request<DeveloperDto>("/api/developer"),
  rotateApiKey: () => request<{ key: string; developer: DeveloperDto }>("/api/developer", { method: "PUT", body: JSON.stringify({ action: "rotate_key" }) }),
  saveWebhook: (webhookUrl: string) =>
    request<{ developer: DeveloperDto }>("/api/developer", { method: "PUT", body: JSON.stringify({ action: "save_webhook", webhookUrl }) }),
  testWebhook: () => request<{ developer: DeveloperDto }>("/api/developer", { method: "POST", body: JSON.stringify({}) }),

  /* -------- CRM sync + deliverability -------- */
  getCrm: () => request<CrmDto>("/api/crm"),
  saveCrm: (provider: string, patch: { connected?: boolean; autoSync?: boolean }) =>
    request<{ sync: CrmSyncDto }>("/api/crm", { method: "PUT", body: JSON.stringify({ provider, ...patch }) }),
  pushCrm: (provider: string, campaignId?: string) =>
    request<{ sync: CrmSyncDto; pushed: number }>("/api/crm", { method: "POST", body: JSON.stringify({ provider, campaignId }) }),
  getDeliverability: () => request<DeliverabilityDto>("/api/deliverability"),
  saveDeliverabilityDomain: (domain: string) =>
    request<{ deliverability: DeliverabilityDto }>("/api/deliverability", { method: "PUT", body: JSON.stringify({ domain }) }),
  verifyDeliverability: (check: "spf" | "dkim" | "dmarc") =>
    request<{ deliverability: DeliverabilityDto }>("/api/deliverability", { method: "POST", body: JSON.stringify({ check }) }),
  startWarmup: () =>
    request<{ deliverability: DeliverabilityDto }>("/api/deliverability", { method: "POST", body: JSON.stringify({ action: "warmup" }) }),
  getWaitlist: () => request<WaitlistInboxDto>("/api/waitlist"),
  patchWaitlist: (id: string, status: "new" | "contacted" | "archived") =>
    request<{ lead: WaitlistLeadDto }>(`/api/waitlist/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  submitWaitlist: (payload: WaitlistSubmitPayload) => request<{ ok: boolean }>("/api/waitlist", { method: "POST", body: JSON.stringify(payload) }),

  /* -------- team lead pool + manager dashboard -------- */
  getTeamDashboard: (params: { range: string; from?: string; to?: string; campaign?: string; rep?: string }) => {
    const qs = new URLSearchParams({ range: params.range });
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.campaign) qs.set("campaign", params.campaign);
    if (params.rep) qs.set("rep", params.rep);
    return request<TeamDashboardDto>(`/api/team/dashboard?${qs}`);
  },
  exportTeamDashboardCsv: (params: { range: string; from?: string; to?: string; campaign?: string; rep?: string }) => {
    const qs = new URLSearchParams({ range: params.range });
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.campaign) qs.set("campaign", params.campaign);
    if (params.rep) qs.set("rep", params.rep);
    return downloadBlob(`/api/team/dashboard/export?${qs}`, `meridian-team-dashboard-${new Date().toISOString().slice(0, 10)}.csv`);
  },
  getRepDetail: (repId: string, params: { range: string; from?: string; to?: string; campaign?: string }) => {
    const qs = new URLSearchParams({ range: params.range });
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    if (params.campaign) qs.set("campaign", params.campaign);
    return request<RepDetailDto>(`/api/team/dashboard/rep/${repId}?${qs}`);
  },
  assignLeads: (campaignId: string, payload: { prospectIds?: string[]; ownerId?: string; mode?: "manual" | "round-robin"; unassignedOnly?: boolean }) =>
    request<{ assigned: number; mode: string; breakdown: { ownerId: string; name: string; assigned: number }[] }>(`/api/campaigns/${campaignId}/assign`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  lockProspect: (id: string) =>
    request<{ ok: boolean; lock: LockStateDto }>(`/api/prospects/${id}/lock`, { method: "POST", body: "{}" }),
  unlockProspect: (id: string) =>
    request<{ ok: boolean; released: boolean }>(`/api/prospects/${id}/lock`, { method: "DELETE" }),
  getLockState: (id: string) => request<LockStateDto>(`/api/prospects/${id}/lock`),
};

/* ---------------- misc ---------------- */

export function parseBrief(json: string | null): ResearchBrief | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as ResearchBrief;
  } catch {
    return null;
  }
}

export function parseIcp(json: string | null): IcpAnalysis | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as IcpAnalysis;
  } catch {
    return null;
  }
}

export function parseMeetingSummary(json: string): MeetingSummaryDto | null {
  try {
    return JSON.parse(json) as MeetingSummaryDto;
  } catch {
    return null;
  }
}

export function parseTimeSinks(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function exportCampaignCsv(prospects: ProspectDto[]) {
  const rows = prospects.map((p) => ({
    "Prospect Name": p.name,
    "Company Name": p.company || "",
    Title: p.title || "",
    Email: p.email || "",
    Phone: p.phone || "",
    Location: p.location || "",
    Industry: p.industry || "",
    "Company Size": p.companySize || "",
    Website: p.website || "",
    LinkedIn: p.linkedinUrl || "",
    "Priority Score": p.score,
    Tier: p.tier.toUpperCase(),
    Status: p.status,
    "Why Call Now": p.briefJson ? (parseBrief(p.briefJson)?.whyCallNow || "").replace(/[\r\n]+/g, " ") : "",
    Source: p.source,
  }));
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `meridian-prospects-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}