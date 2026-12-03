export type PlanId = "free" | "pro" | "scale";

export interface PlanConfig {
  id: PlanId;
  name: string;
  price: number;
  priceAnnual: number;
  tagline: string;
  aiLeadsPerCampaign: number;
  csvLeadsPerCampaign: number;
  monthlyLeads: number;
  campaigns: number;
  integrations: boolean;
  deepResearch: boolean;
  seats: number;
  highlight?: boolean;
  features: string[];
}

/**
 * Single source of truth for plans and limits.
 *
 * Every new account starts on `free`. Paid plans (`pro`, `scale`) are only
 * reachable through the checkout flow (/api/billing/checkout) — the profile
 * API no longer accepts plan changes.
 */
export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    priceAnnual: 0,
    tagline: "Everything you need to book your first meetings",
    aiLeadsPerCampaign: 10,
    csvLeadsPerCampaign: 25,
    monthlyLeads: 50,
    campaigns: 1,
    integrations: false,
    deepResearch: true,
    seats: 1,
    features: [
      "1 active campaign",
      "10 AI-sourced leads per campaign",
      "25 CSV leads per campaign",
      "50 researched leads / month",
      "Deep research briefs on every lead",
      "Priority ranking & call openers",
      "Email + LinkedIn outreach drafts",
      "Public meeting link with booking page",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 49,
    priceAnnual: 39,
    tagline: "For founders and first SDRs running real volume",
    aiLeadsPerCampaign: 75,
    csvLeadsPerCampaign: 2000,
    monthlyLeads: 2500,
    campaigns: 10,
    integrations: true,
    deepResearch: true,
    seats: 5,
    highlight: true,
    features: [
      "10 active campaigns",
      "75 AI-sourced leads per campaign",
      "2,000 CSV leads per campaign",
      "2,500 researched leads / month",
      "Apollo & Lusha integrations (BYOK)",
      "Priority AI research queue",
      "Team workspaces & shared briefs",
      "5 seats included",
    ],
  },
  scale: {
    id: "scale",
    name: "Scale",
    price: 249,
    priceAnnual: 199,
    tagline: "For revenue orgs running outbound as a core channel",
    aiLeadsPerCampaign: 250,
    csvLeadsPerCampaign: 10000,
    monthlyLeads: 10000,
    campaigns: 999,
    integrations: true,
    deepResearch: true,
    seats: 999,
    features: [
      "Unlimited campaigns",
      "250 AI-sourced leads per campaign",
      "10,000 CSV leads per campaign",
      "10,000 researched leads / month",
      "Custom research playbooks",
      "CRM sync (HubSpot, Salesforce)",
      "Priority support & dedicated CSM",
    ],
  },
};

/** Plan ids that can be purchased through checkout. */
export const PAID_PLAN_IDS: PlanId[] = ["pro", "scale"];

export function isPaidPlan(planId: string): planId is Exclude<PlanId, "free"> {
  return PAID_PLAN_IDS.includes(planId as PlanId);
}

export function getPlan(planId: string | null | undefined): PlanConfig {
  if (planId && planId in PLANS) return PLANS[planId as PlanId];
  /* Unknown / legacy plan values (old "demo" and "starter" accounts) fall back to free. */
  return PLANS.free;
}

/** The next paid upgrade target for the current plan — used by upgrade CTAs. */
export function upgradeTarget(planId: string | null | undefined): PlanConfig {
  const plan = getPlan(planId);
  return plan.id === "scale" ? PLANS.scale : PLANS.pro;
}
