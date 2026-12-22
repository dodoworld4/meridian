import "server-only";
import { db } from "@/lib/db";

/** Canonical funnel events. Keep in sync with the owner funnel screen. */
export const FUNNEL_EVENTS = [
  "signup",
  "campaign_created",
  "research_started",
  "brief_opened",
  "draft_copied",
  "limit_hit",
  "upgrade_clicked",
  "checkout_requested",
  "checkout_completed",
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENTS)[number];

/** Events the browser is allowed to record about itself. */
export const CLIENT_FUNNEL_EVENTS: FunnelEventName[] = ["upgrade_clicked", "brief_opened", "draft_copied"];

export interface FunnelProps {
  userId?: string | null;
  accountId?: string | null;
  campaignId?: string | null;
  prospectId?: string | null;
  plan?: string | null;
  meta?: Record<string, string | number | boolean | null | undefined>;
}

/**
 * Record a funnel event. Best-effort: analytics must never break the request
 * that triggered it. `meta` is stored as JSON and truncated defensively.
 */
export async function track(name: FunnelEventName, props: FunnelProps = {}): Promise<void> {
  try {
    const meta = props.meta ? JSON.stringify(props.meta).slice(0, 2000) : null;
    await db.funnelEvent.create({
      data: {
        name,
        userId: props.userId ?? null,
        accountId: props.accountId ?? null,
        campaignId: props.campaignId ?? null,
        prospectId: props.prospectId ?? null,
        plan: props.plan ?? null,
        meta,
      },
    });
  } catch (err) {
    console.warn("funnel.track_failed", { name, error: err instanceof Error ? err.name : "Error" });
  }
}
