"use client";
import type { SellerProfile } from "./seller-knowledge";
type SellerResult = {profile: SellerProfile|null; overridden:boolean};
const sellerPath = (id?:string) => "/api/seller-knowledge" + (id ? "?campaignId="+encodeURIComponent(id) : "");

import Papa from "papaparse";
export { parseLeadFile, parseLeadText, rowsToImport, type ParsedFile } from "./lead-import";
import type { IcpAnalysis, ResearchBrief } from "@/lib/types";
import type { CampaignFilters } from "@/lib/filters";
import type { BuyerIcp, BuyerInput, LeadSignal, TargetCandidate, PilotResults, outcomes, rejectionReasons } from "@/lib/campaign-intelligence";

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
  hasPdl?: boolean;
  isDemo: boolean;
  isOwner?: boolean;
  pilot?: boolean;
  lastLoginAt: string | null;
}

export type ProspectPatch = Partial<{
  status: string; notes: string; watched: boolean; email: string; phone: string;
  callNote: string; callResult: string; followUpAt: string | null;
  outcome: (typeof outcomes)[number] | null; outcomeReason: (typeof rejectionReasons)[number] | null;
}>;

export interface ProspectDto {
  callPreview?: string;
  callContext?: {goal?:string;minutes?:number;question?:string;approvedReply?:{objection:string;response:string}};
  sellerOffer?: string;
  id: string;
  outcome?: (typeof outcomes)[number] | null;
  outcomeReason?: (typeof rejectionReasons)[number] | null;
  recentSignal?: LeadSignal | null;
  targetAccountEvidence?: TargetCandidate | null;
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
  briefPending?: boolean;
  sourceUrl?: string | null;
  evidence?: string | null;
  notes: string | null;
  watchedAt: string | null;
  followUpAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignDto {
  callContext?: ProspectDto["callContext"];
  sellerOffer?: string;
  buyerIcp?: BuyerIcp | null;
  previewEvidenceJson?: string | null;
  isSample?: boolean;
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
  briefsUsedThisMonth: number;
  webProspectsThisMonth: number;
  campaigns: number;
  campaignLimit: number;
  prospects: number;
  briefsLimit: number;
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

export interface PlanRequestDto {
  id: string;
  plan: string;
  cycle: string;
  status: string;
  createdAt: string;
}

export interface CheckoutResponse {
  mode: "request_access" | "checkout";
  message?: string;
  url?: string;
  sessionId?: string;
  request?: PlanRequestDto;
  plan?: PlanDto;
}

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

export interface CampaignJobDto {
  id: string;
  phase: "search" | "research" | "signals" | "target";
  items: import("./research/work-items").WorkItem[];
  nextRunAt?: string | null;
  targetUrl?: string | null;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  requested: number;
  found: number;
  round: number;
  total: number;
  cursor: number;
  saved: number;
  preliminary: number;
  failed: number;
  warning: string | null;
  updatedAt: string;
}

export interface SignalDto {
  sourceUrl: string | null;
  publishedAt: string | null;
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
  job?: CampaignJobDto | null;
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

type ImportResult = { inserted: number; insertedIds: string[]; duplicates: number; skipped: number; truncated: number; errors: string[] };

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
    } catch (err) {
      throw new Error(`${result.inserted} leads saved before the import stopped. Retry the file to resume; existing leads will be skipped. ${err instanceof Error ? err.message : ""}`);
    }
    onProgress?.(offset + batch.length, rows.length);
  }
  return result;
}

export const api = {
  sellerKnowledge:(id?:string)=>request<SellerResult>(sellerPath(id)),
  saveSellerKnowledge:(id:string|undefined,profile:SellerProfile|null)=>request<SellerResult>(sellerPath(id),{method:"PUT",body:JSON.stringify(profile)}),
  me: () => request<{ user: UserDto | null }>("/api/auth/me"),
  login: (email: string, password: string) =>
    request<{ user: UserDto }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  signup: (payload: { email: string; password: string; name?: string; company?: string }) =>
    request<{ user: UserDto }>("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: JSON.stringify({}) }),
  updateProfile: (patch: { name?: string; company?: string }) =>
    request<{ user: UserDto }>("/api/auth/profile", { method: "PATCH", body: JSON.stringify(patch) }),

  /* -------- billing -------- */
  checkout: (plan: "solo" | "team" | "scale", cycle: BillingCycle) =>
    request<CheckoutResponse>("/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan, cycle }),
    }),
  cancelPlan: () =>
    request<{ user: UserDto }>("/api/billing/cancel", { method: "POST", body: JSON.stringify({}) }),
  getPayments: () => request<{ plan: PlanDto; payments: PaymentDto[] }>("/api/billing/payments"),
  billingPortal: () => request<{ available: boolean; plan: string; request: PlanRequestDto | null; reason: string | null }>("/api/billing/portal"),
  trackEvent: (name: "upgrade_clicked" | "brief_opened" | "draft_copied", meta?: Record<string, string | number | boolean | null | undefined>) =>
    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, meta }),
      keepalive: true,
    }).catch(() => undefined),
  changePassword: (currentPassword: string | undefined, newPassword: string) =>
    request<{ user: UserDto; message: string }>("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify(currentPassword ? { currentPassword, newPassword } : { newPassword }),
    }),
  logoutAll: () => request<{ ok: boolean; message: string }>("/api/auth/logout-all", { method: "POST", body: JSON.stringify({}) }),
  getAudit: (limit = 50) => request<{ logs: AuditLogDto[] }>(`/api/audit?limit=${limit}`),

  listCampaigns: () => request<{ campaigns: CampaignSummaryDto[] }>("/api/campaigns"),
  getCampaign: (id: string) => request<{ campaign: CampaignDto; prospects: ProspectDto[] }>(`/api/campaigns/${id}`),
  createCampaign: (name: string, brief: string, filters?: CampaignFilters, buyerIcp?: BuyerInput) =>
    request<{ campaign: CampaignDto }>("/api/campaigns", {
      method: "POST",
      body: JSON.stringify({ name, brief, filters: filters ?? {}, buyerIcp }),
    }),
  updateCampaign: (id: string, patch: Partial<{ name: string; brief: string; status: string; filters: CampaignFilters; buyerIcp: BuyerInput }>) =>
    request<{ campaign: CampaignDto }>(`/api/campaigns/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteCampaign: (id: string) => request<{ ok: boolean }>(`/api/campaigns/${id}`, { method: "DELETE" }),

  analyzeCampaign: (id: string) =>
    request<{ campaign: CampaignDto; icp: IcpAnalysis }>(`/api/campaigns/${id}/analyze`, { method: "POST", body: JSON.stringify({}) }),
  websiteIcp: (website: string) => request<{ icp: BuyerIcp }>("/api/campaigns/website-icp", { method: "POST", body: JSON.stringify({ website }) }),
  retryItem: (campaignId: string, jobId: string, itemId: string) =>
    request<{ job: CampaignJobDto }>(`/api/campaigns/${campaignId}/research-batch`, { method: "PATCH", body: JSON.stringify({ jobId, itemId }) }),
  targetStatus: (campaignId: string) =>
    request<{ job: CampaignJobDto | null; runId: string | null; candidates: TargetCandidate[] }>(`/api/campaigns/${campaignId}/target-account`),
  targetAccount: (campaignId: string, website: string) =>
    request<{ job: CampaignJobDto; runId: string | null; candidates: TargetCandidate[] }>(`/api/campaigns/${campaignId}/target-account`, { method: "POST", body: JSON.stringify({ action: "search", website }) }),
  addTargetCandidates: (campaignId: string, runId: string, ids: string[]) =>
    request<{ inserted: number; duplicates: number }>(`/api/campaigns/${campaignId}/target-account`, { method: "POST", body: JSON.stringify({ action: "add", runId, ids }) }),
  pilotResults: () => request<{ results: PilotResults; scope: "account" | "assigned" }>("/api/pilot"),
  parseBrief: (text: string) =>
    request<{ filters: CampaignFilters; suggestedName: string | null; understood: string | null }>(
      "/api/campaigns/parse-brief",
      { method: "POST", body: JSON.stringify({ text }) }
    ),
  sourceLeads: (id: string, count: number, researchAfter = false) =>
    request<{ job: CampaignJobDto }>(`/api/campaigns/${id}/source`, {
      method: "POST", body: JSON.stringify({ count, researchAfter }),
    }),
  importRows: importLeadRows,
  researchBatch: (id: string, prospectIds?: string[], force = false) =>
    request<{ job: CampaignJobDto }>(`/api/campaigns/${id}/research-batch`, {
      method: "POST", body: JSON.stringify({ prospectIds, force }),
    }),
  researchStatus: async (id: string, previous?: CampaignJobDto | null) => {
    const query = previous ? "?revision=" + encodeURIComponent(previous.id + "." + previous.updatedAt) : "";
    const result = await request<{ job: CampaignJobDto | null } | { unchanged: true }>(`/api/campaigns/${id}/research-batch` + query);
    return "unchanged" in result ? { job: previous ?? null } : result;
  },
  stopResearch: (id: string, run: string) =>
    request<{ job: CampaignJobDto | null }>(`/api/campaigns/${id}/research-batch?run=${encodeURIComponent(run)}`, { method: "DELETE" }),
  syncIntegration: (id: string, provider: "apollo" | "lusha", count: number, activeHiring = false) =>
    request<{ inserted: number; provider: string; found: number; warning?: string }>(`/api/campaigns/${id}/integrations-sync`, {
      method: "POST",
      body: JSON.stringify({ provider, count, activeHiring }),
    }),

  updateProspect: (id: string, patch: ProspectPatch) =>
    request<{ prospect: ProspectDto }>(`/api/prospects/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteProspect: (id: string) => request<{ ok: boolean }>(`/api/prospects/${id}`, { method: "DELETE" }),
  getProspect: (id: string) => request<{ prospect: ProspectDto; activity: ActivityEventDto[]; canEdit: boolean }>(`/api/prospects/${id}`),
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
    request<{ job: CampaignJobDto; campaignId: string }>(`/api/prospects/${id}/research`, { method: "POST", body: JSON.stringify({}) }),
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
    request<SignalsDto>(`/api/campaigns/${campaignId}/signals`, {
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
