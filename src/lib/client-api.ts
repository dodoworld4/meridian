"use client";

import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { IcpAnalysis, ResearchBrief } from "@/lib/types";
import type { CampaignFilters } from "@/lib/filters";

/* ---------------- DTOs ---------------- */

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  plan: string;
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
  email?: string | null;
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
    request<{ prospects: ProspectDto[]; found: number; requested: number; planLimit: number }>(`/api/campaigns/${id}/source`, {
      method: "POST",
      body: JSON.stringify({ count }),
    }),
  importRows: (id: string, rows: ImportRow[]) =>
    request<{ inserted: number; duplicates: number; skipped: number; truncated: number; errors: string[] }>(
      `/api/campaigns/${id}/import`,
      { method: "POST", body: JSON.stringify({ rows }) }
    ),
  researchBatch: (id: string, prospectIds?: string[]) =>
    request<{ researched: number; results: { id: string; name: string; score: number; tier: string; ok: boolean; error?: string }[]; remaining: number }>(
      `/api/campaigns/${id}/research-batch`,
      { method: "POST", body: JSON.stringify(prospectIds ? { prospectIds } : {}) }
    ),
  syncIntegration: (id: string, provider: "apollo" | "lusha", count: number) =>
    request<{ inserted: number; provider: string; found: number }>(`/api/campaigns/${id}/integrations-sync`, {
      method: "POST",
      body: JSON.stringify({ provider, count }),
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
  outlookMailbox: () => request<{ configured: boolean; email: string | null }>("/api/outlook"),
  disconnectOutlook: () => request<{ ok: boolean }>("/api/outlook", { method: "DELETE" }),
  sendOutlook: (id: string, details: { test: boolean; from: string; to: string; updatedAt: string }) =>
    request<{ submitted: true; test: boolean }>(`/api/outreach/${id}/outlook`, { method: "POST", body: JSON.stringify(details) }),

  listOutreach: (campaignId: string) => request<{ outreach: OutreachDto[] }>(`/api/campaigns/${campaignId}/outreach`),
  generateOutreach: (campaignId: string, prospectIds?: string[]) =>
    request<{ created: number; outreach: OutreachDto[] }>(`/api/campaigns/${campaignId}/outreach`, {
      method: "POST",
      body: JSON.stringify(prospectIds ? { prospectIds } : {}),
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
    request<{ added: number; signals: SignalDto[]; lastRefreshAt: string }>(`/api/campaigns/${campaignId}/signals`, {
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
};

/* ---------------- parsing helpers ---------------- */

const FIELD_ALIASES: Record<string, string[]> = {
  name: ["name", "prospect name", "full name", "contact name", "lead name", "first name", "firstname", "contact", "person"],
  company: ["company", "company name", "organization", "org", "account", "account name", "employer", "firm"],
  title: ["title", "job title", "role", "position", "designation"],
  email: ["email", "email address", "work email", "mail"],
  phone: ["phone", "phone number", "mobile", "cell", "contact number"],
  location: ["location", "city", "country", "region", "address", "state"],
  industry: ["industry", "vertical", "sector"],
  companySize: ["company size", "employees", "headcount", "size", "employee count"],
  website: ["website", "url", "domain", "site", "company url"],
  linkedinUrl: ["linkedin", "linkedin url", "linkedin profile", "profile"],
};

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function mapColumn(field: string, headers: string[]): string | null {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeKey(h) }));
  const aliases = FIELD_ALIASES[field] || [field];
  // exact alias match first
  for (const alias of aliases) {
    const hit = normalized.find((h) => h.norm === alias);
    if (hit) return hit.raw;
  }
  // contains match second
  for (const alias of aliases) {
    const hit = normalized.find((h) => h.norm.includes(alias));
    if (hit) return hit.raw;
  }
  return null;
}

export function rowsToImport(rows: Record<string, string>[], mapping: Record<string, string | null>): ImportRow[] {
  return rows.map((row) => {
    const out: ImportRow = {};
    (Object.keys(mapping) as Array<keyof ImportRow>).forEach((field) => {
      const col = mapping[field];
      const value = col ? row[col]?.trim() : undefined;
      if (value) out[field] = value;
    });
    return out;
  });
}

export interface ParsedFile {
  headers: string[];
  rows: Record<string, string>[];
  mapping: Record<string, string | null>;
}

export async function parseLeadFile(file: File): Promise<ParsedFile> {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "csv" || ext === "txt" || file.type === "text/csv") {
    const text = await file.text();
    return parseLeadText(text);
  }
  if (ext === "xlsx" || ext === "xls") {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { defval: "", raw: false });
    if (json.length === 0) throw new Error("The spreadsheet appears to be empty.");
    const headers = Object.keys(json[0] || {});
    const mapping: Record<string, string | null> = {};
    for (const field of FIELD_LIST) {
      mapping[field] = mapColumn(field, headers);
    }
    return { headers, rows: json, mapping };
  }
  throw new Error("Unsupported file type. Upload a .csv, .xlsx or .xls file.");
}

const FIELD_LIST = ["name", "company", "title", "email", "phone", "location", "industry", "companySize", "website", "linkedinUrl"] as const;

/** Parse pasted CSV / TSV / pipe-separated text — delimiter is auto-detected. */
export function parseLeadText(text: string): Promise<ParsedFile> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(text.trim(), {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim(),
      complete: (result) => {
        const headers = (result.meta.fields || []).filter(Boolean) as string[];
        if (headers.length === 0) {
          reject(new Error("Could not detect headers. Make sure the first row contains column names like Prospect Name and Company Name."));
          return;
        }
        const rows = result.data.filter((r) => Object.values(r).some((v) => (v || "").toString().trim() !== ""));
        if (rows.length === 0) {
          reject(new Error("No data rows found below the header row."));
          return;
        }
        const mapping: Record<string, string | null> = {};
        for (const field of FIELD_LIST) {
          mapping[field] = mapColumn(field, headers);
        }
        resolve({ headers, rows, mapping });
      },
      error: (err: Error) => reject(new Error(`Parse error: ${err.message}`)),
    });
  });
}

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
