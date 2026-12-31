import "server-only";
import { confirmedBuyer } from "./campaign-intelligence";
import { db } from "@/lib/db";
import { sellerSchema, type SellerProfile } from "./seller-knowledge";

export const sellerKind = "seller_profile";
export function sellerKey(accountId:string, campaignId?:string) {
  return "seller:" + accountId + ":" + (campaignId || "default");
}

// Account-scoped keys keep the shared playbook separate from a rep's personal memories.
export async function loadSeller(accountId:string, campaignId?:string) {
  const base = sellerKey(accountId);
  const key = sellerKey(accountId, campaignId);
  const rows = await db.memoryEntry.findMany({
    where:{ id:{in:[base,key]}, kind:sellerKind, archived:false },
    select:{ id:true, body:true },
  });
  function read(id:string): SellerProfile | null {
    const row=rows.find(r=>r.id===id);
    if(!row)return null;
    return sellerSchema.parse(JSON.parse(row.body));
  }
  const override=campaignId ? read(key) : null;
  return {profile:override ?? read(base), overridden:!!override};
}

export async function callContext(campaign:{accountId:string|null;id:string;buyerIcp:unknown;icpJson:string|null}) {
  const seller=campaign.accountId ? (await loadSeller(campaign.accountId,campaign.id)).profile : null;
  let analysis;
  try { analysis=JSON.parse(campaign.icpJson||"null"); } catch { analysis=null; }
  const offer=seller?.offer || confirmedBuyer(campaign.buyerIcp)?.productSummary || analysis?.productSummary;
  const question=analysis?.discoveryQuestions?.[0];
  return {
    sellerOffer:typeof offer==="string"?offer.slice(0,350):undefined,
    callContext:{goal:seller?.goal,minutes:seller?.minutes,
      approvedReply:seller?.objection && seller.response ? {objection:seller.objection,response:seller.response}:undefined,
      question:typeof question==="string"&&question.endsWith("?")&&question.length<180?question:undefined},
  };
}
