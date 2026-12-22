/**
 * Single source of truth for plan names, prices, brief allowances, seats and
 * limits. Pure data with no server imports so marketing pages, the checkout
 * view, the workspace and billing can all read the same catalogue.
 *
 * Server-side enforcement lives in `src/lib/account.ts`, which derives its
 * limits from this file.
 */

export type PlanTier = "trial" | "solo" | "team" | "scale" | "enterprise";
export type PaidTier = "solo" | "team" | "scale";
export type BillingCycle = "monthly" | "annual";
/** Internal account plans also include "unlimited" for demo/owner accounts. */
export type AccountPlan = PlanTier | "unlimited";

export interface PlanEntitlement {
  id: PlanTier;
  name: string;
  /** Monthly price in USD. `null` for custom-priced Enterprise. */
  monthly: number | null;
  /** Monthly-equivalent price in USD when billed annually (2 months free). */
  annualMonthly: number | null;
  /** Total charged once per year in USD. */
  annualTotal: number | null;
  tagline: string;
  /** Research briefs included. `null` means custom (Enterprise). */
  briefs: number | null;
  /** Workspace seats including the admin. `null` means custom. */
  seats: number | null;
  /** Active campaigns allowed. `null` means unlimited. */
  campaigns: number | null;
  aiLeadsPerCampaign: number;
  csvLeadsPerCampaign: number;
  integrations: boolean;
  features: string[];
  highlight?: boolean;
  cta: string;
  purchase: "trial" | "request_access" | "contact";
}

export const TRIAL_DAYS = 7;

export const PLAN_CATALOG: Record<PlanTier, PlanEntitlement> = {
  trial: {
    id: "trial",
    name: "Free trial",
    monthly: 0,
    annualMonthly: 0,
    annualTotal: 0,
    tagline: "Prove one brief is worth paying for.",
    briefs: 20,
    seats: 1,
    campaigns: 1,
    aiLeadsPerCampaign: 10,
    csvLeadsPerCampaign: 25,
    integrations: false,
    features: ["1 user", "1 active campaign", "20 research briefs total", "No credit card required"],
    cta: "Start free trial",
    purchase: "trial",
  },
  solo: {
    id: "solo",
    name: "Solo",
    monthly: 29,
    annualMonthly: 24,
    annualTotal: 290,
    tagline: "For a founder or one seller running outbound alone.",
    briefs: 200,
    seats: 1,
    campaigns: 3,
    aiLeadsPerCampaign: 40,
    csvLeadsPerCampaign: 2000,
    integrations: true,
    features: ["1 user", "3 active campaigns", "200 briefs per month", "ICP ranking on your home page"],
    cta: "Request access",
    purchase: "request_access",
  },
  team: {
    id: "team",
    name: "Team",
    monthly: 79,
    annualMonthly: 66,
    annualTotal: 790,
    tagline: "For a pod sharing one pipeline.",
    briefs: 600,
    seats: 3,
    campaigns: 10,
    aiLeadsPerCampaign: 40,
    csvLeadsPerCampaign: 5000,
    integrations: true,
    highlight: true,
    features: [
      "3 users including admin",
      "10 active campaigns",
      "600 shared briefs per month",
      "Team access and lead assignment",
    ],
    cta: "Request access",
    purchase: "request_access",
  },
  scale: {
    id: "scale",
    name: "Scale",
    monthly: 199,
    annualMonthly: 166,
    annualTotal: 1990,
    tagline: "For a revenue team running outbound as a channel.",
    briefs: 2000,
    seats: 10,
    campaigns: null,
    aiLeadsPerCampaign: 250,
    csvLeadsPerCampaign: 10000,
    integrations: true,
    features: [
      "10 users including admin",
      "Unlimited campaigns",
      "2,000 briefs per month",
      "API access, CRM push and custom playbooks",
      "Priority support",
    ],
    cta: "Request access",
    purchase: "request_access",
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    monthly: null,
    annualMonthly: null,
    annualTotal: null,
    tagline: "For larger teams with custom requirements.",
    briefs: null,
    seats: null,
    campaigns: null,
    aiLeadsPerCampaign: 250,
    csvLeadsPerCampaign: 10000,
    integrations: true,
    features: [
      "Custom users, campaigns and briefs",
      "SSO, DPA and a named CSM",
      "Managed-research credits",
      "Contact sales for terms",
    ],
    cta: "Talk to us",
    purchase: "contact",
  },
};

/** Tiers shown on the marketing site and pricing pages, in order. */
export const PUBLIC_TIERS: PlanTier[] = ["trial", "solo", "team", "scale", "enterprise"];

/** Tiers that can be requested through checkout or set by the owner. */
export const PAID_PLAN_IDS: PaidTier[] = ["solo", "team", "scale"];

/** Every value the Account.plan column may hold. */
export const ACCOUNT_PLAN_IDS: AccountPlan[] = ["trial", "solo", "team", "scale", "enterprise", "unlimited"];

export const PRICING_FOOTNOTES = {
  briefs:
    "One brief covers one researched lead. Re-research uses another brief; imports and discovery use none. Monthly briefs reset without rollover.",
  billing:
    "Prices in USD per workspace. Annual billing is 12 months for the price of 10 (2 months free). Taxes may apply.",
  activation: "Paid plans are activated by Meridian after payment is confirmed.",
  afterTrial:
    "After the 7-day trial, new research pauses until you choose a plan — your campaigns and saved briefs stay viewable.",
  allowance:
    "Every plan's brief allowance is capped at price ÷ (4 × measured cost per brief), which holds a 75% gross-margin floor.",
} as const;

export function isPlanTier(value: string | null | undefined): value is PlanTier {
  return Boolean(value && Object.hasOwn(PLAN_CATALOG, value));
}

export function isPaidTier(value: string | null | undefined): value is PaidTier {
  return Boolean(value && (PAID_PLAN_IDS as string[]).includes(value));
}

export function isAccountPlan(value: string | null | undefined): value is AccountPlan {
  return Boolean(value && (ACCOUNT_PLAN_IDS as string[]).includes(value));
}

export function getEntitlement(id: string | null | undefined): PlanEntitlement {
  return isPlanTier(id) ? PLAN_CATALOG[id] : PLAN_CATALOG.trial;
}

/** Monthly-equivalent price in USD for a tier and billing cycle. */
export function priceFor(id: PlanTier, cycle: BillingCycle): number | null {
  const tier = PLAN_CATALOG[id];
  return cycle === "annual" ? tier.annualMonthly : tier.monthly;
}

/** Total charged per billing period in USD. */
export function chargeTotalFor(id: PlanTier, cycle: BillingCycle): number | null {
  const tier = PLAN_CATALOG[id];
  if (tier.monthly === null) return null;
  return cycle === "annual" ? tier.annualTotal : tier.monthly;
}

export function formatUsd(amount: number | null): string {
  return amount === null ? "Custom" : `$${amount}`;
}

/** Human-readable brief allowance: "200 briefs / month" or "Custom". */
export function briefsLabel(id: PlanTier): string {
  const tier = PLAN_CATALOG[id];
  if (tier.briefs === null) return "Custom briefs";
  return `${tier.briefs} brief${tier.briefs === 1 ? "" : "s"}`;
}
