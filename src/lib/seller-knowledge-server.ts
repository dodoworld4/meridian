import "server-only";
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
