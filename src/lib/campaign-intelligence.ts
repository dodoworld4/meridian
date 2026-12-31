import { z } from "zod";
import type { IcpAnalysis } from "./types";

export const outcomes = ["responded", "interested", "meeting_booked", "converted", "follow_up_later", "not_a_fit"] as const;
export const outcomeLabels: Record<(typeof outcomes)[number], string> = {
  responded: "Responded", interested: "Interested", meeting_booked: "Meeting booked",
  converted: "Converted", follow_up_later: "Follow up later", not_a_fit: "Not a fit",
};
export const rejectionReasons = ["Wrong industry", "Wrong size", "Wrong role", "Already a customer", "Other"] as const;

export const sourceLink = z.string().max(1500).url().refine((value) => /^https?:\/\//.test(value));
const tags = z.array(z.string().trim().min(1).max(110)).max(10);
export const buyerFields = z.object({
  productSummary: z.string().trim().min(3).max(350),
  targetIndustries: tags,
  companySize: z.string().trim().max(110),
  targetRegions: tags,
  targetTitles: tags,
  painPoints: tags,
  buyingSignals: tags,
});
export const buyerInput = buyerFields.extend({ website: sourceLink.nullable() });
export const buyerIcpSchema = buyerInput.extend({
  sources: z.array(sourceLink).max(4),
  olderResults: z.boolean().optional(),
  usingBackup: z.boolean().optional(),
  analysisMode: z.enum(["ai", "website-text", "partial"]).optional(),
});
export type BuyerInput = z.infer<typeof buyerInput>;
export type BuyerIcp = z.infer<typeof buyerIcpSchema>;
export const emptyBuyer: BuyerIcp = {
  website: null, sources: [], productSummary: "", targetIndustries: [], companySize: "",
  targetRegions: [], targetTitles: [], painPoints: [], buyingSignals: [],
};

export const signalSchema = z.object({
  headline: z.string().min(1).max(220),
  url: sourceLink,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["funding", "expansion", "launch", "leadership", "hiring", "tech", "risk", "acquisition", "public update"]),
});
export type LeadSignal = z.infer<typeof signalSchema>;
export const contactSchema = z.object({
  value: z.string().min(3).max(160),
  url: sourceLink,
  verification: z.enum(["verified", "unverified"]),
});
export const candidateSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(3).max(120),
  company: z.string().min(1).max(160),
  title: z.string().min(2).max(160),
  website: sourceLink,
  sources: z.array(sourceLink).min(1).max(4),
  fit: z.number().int().min(0).max(100),
  reason: z.string().min(1).max(240),
  confidence: z.enum(["High", "Medium"]),
  email: contactSchema.nullable(),
  phone: contactSchema.nullable(),
});
export type TargetCandidate = z.infer<typeof candidateSchema>;
export type PilotResults = {
  startsAt: string; endsAt: string; delivered: number; qualified: number; replies: number; meetings: number;
};

export function confirmedBuyer(value: unknown): BuyerIcp | null {
  return buyerIcpSchema.safeParse(value).data ?? null;
}

export function buyerContext(brief: string, value: unknown) {
  const p = confirmedBuyer(value);
  if (!p) return brief;
  return [
    "User-confirmed ICP (prefer this when targeting conflicts with prior notes):",
    `Offer: ${p.productSummary}`,
    `Industries: ${p.targetIndustries.join(", ")}; size: ${p.companySize}; regions: ${p.targetRegions.join(", ")}`,
    `Personas: ${p.targetTitles.join(", ")}; pains: ${p.painPoints.join(", ")}; signals: ${p.buyingSignals.join(", ")}`,
    brief,
  ].join("\n");
}

export function applyConfirmedBuyer(icp: IcpAnalysis | null, value: unknown): IcpAnalysis | null {
  const buyer = confirmedBuyer(value);
  if (!buyer) return icp;
  return {
    marketSummary: icp?.marketSummary || [buyer.targetIndustries.join(", "), buyer.companySize, buyer.targetRegions.join(", ")].filter(Boolean).join(" · "),
    pitchAngle: icp?.pitchAngle ?? buyer.productSummary,
    searchQueries: icp?.searchQueries?.length ? icp.searchQueries : [
      [...buyer.targetRegions.slice(0, 2), ...buyer.targetIndustries.slice(0, 2), ...buyer.targetTitles.slice(0, 2), "leadership team"].join(" "),
    ],
    discoveryQuestions: icp?.discoveryQuestions ?? [],
    productSummary: buyer.productSummary,
    targetIndustries: buyer.targetIndustries,
    targetTitles: buyer.targetTitles,
    targetRegions: buyer.targetRegions,
    companySize: buyer.companySize,
    buyingSignals: buyer.buyingSignals,
    painPoints: buyer.painPoints,
  };
}

export const inCallList = (outcome: string | null | undefined) => outcome !== "not_a_fit";

export function recentLeadSignal(value: unknown, now = Date.now()) {
  const signal = signalSchema.safeParse(value).data;
  const age = signal ? (now - Date.parse(signal.date)) / 86400000 : Infinity;
  return age >= 0 && age < 120 ? signal : undefined;
}

export function companyLabel(company?:string|null) {
  return (company || "").trim().replace(/(?:[,\s]+(?:private|pvt|limited|ltd|incorporated|inc|llc|plc|corp|corporation)\.?)+$/i,"").trim();
}

export function relevantHeadline(headline:string, person:{name?:string|null;company?:string|null}) {
  const normalize=(value:string)=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const text=" "+normalize(headline)+" ";
  const account=normalize(companyLabel(person.company));
  const name=normalize(person.name||"");
  return !!((account.length>=2 && text.includes(" "+account+" ")) ||
    (name.includes(" ") && text.includes(" "+name+" ")));
}
