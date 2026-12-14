import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/rate-limit";

/**
 * Audit trail — records security-relevant actions.
 * Best-effort: an audit failure must never break the user's request.
 */
export async function logAudit(
  userId: string | null | undefined,
  action: string,
  detail?: string,
  req?: NextRequest
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: userId || "anonymous",
        action,
        detail: detail ? detail.slice(0, 500) : null,
        ip: req ? clientIp(req) : null,
        userAgent: req?.headers.get("user-agent")?.slice(0, 200) || null,
      },
    });
  } catch (err) {
    console.error("audit log failed:", err instanceof Error ? err.message : err);
  }
}

/** Per-prospect pipeline timeline events (rendered in the lead drawer). */
export async function logActivity(
  prospectId: string,
  campaignId: string,
  userId: string,
  type: string,
  message?: string
): Promise<void> {
  try {
    await db.activityEvent.create({
      data: { prospectId, campaignId, userId, type, message: message ? message.slice(0, 400) : null },
    });
  } catch (err) {
    console.error("activity log failed:", err instanceof Error ? err.message : err);
  }
}

export const AUDIT = {
  SIGNUP: "auth.signup",
  LOGIN_SUCCESS: "auth.login.success",
  LOGIN_FAILED: "auth.login.failed",
  LOGIN_RATE_LIMITED: "auth.login.rate_limited",
  GOOGLE_LOGIN_SUCCESS: "auth.google.success",
  GOOGLE_LOGIN_FAILED: "auth.google.failed",
  LOGOUT: "auth.logout",
  LOGOUT_ALL: "auth.logout_all",
  PASSWORD_CHANGED: "auth.password_changed",
  PROFILE_UPDATED: "account.profile_updated",
  PLAN_CHANGED: "account.plan_changed",
  KEYS_SAVED: "integrations.keys_saved",
  INTEGRATION_SYNC: "integrations.sync",
  CAMPAIGN_CREATED: "campaign.created",
  CAMPAIGN_UPDATED: "campaign.updated",
  CAMPAIGN_DELETED: "campaign.deleted",
  CAMPAIGN_IMPORTED: "campaign.imported",
  CAMPAIGN_AI_SOURCED: "campaign.ai_sourced",
  CAMPAIGN_EXPORTED: "campaign.exported",
  CAMPAIGN_ANALYZED: "campaign.analyzed",
  CAMPAIGN_BULK_ACTION: "campaign.bulk_action",
  RESEARCH_BATCH: "research.batch",
  RESEARCH_SINGLE: "research.single",
  RESEARCH_PREVIEW: "research.preview",
  MANAGED_RESEARCH_REQUEST: "research.managed_request",
  PROSPECT_DELETED: "prospect.deleted",
  PROSPECT_STATUS: "prospect.status_changed",
  OUTREACH_GENERATED: "outreach.generated",
  OUTREACH_UPDATED: "outreach.updated",
  OUTREACH_SENT: "outreach.sent",
  OUTREACH_DELETED: "outreach.deleted",
  REPLY_ACTION: "reply.action",
  REPLY_SEEDED: "reply.seeded",
  MEETING_LOGGED: "meeting.logged",
  WAITLIST_SUBMIT: "waitlist.submitted",
  WAITLIST_STATUS: "waitlist.status_changed",
  RATE_LIMITED: "security.rate_limited",
} as const;
