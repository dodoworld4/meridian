import { confirmedBuyer } from "./campaign-intelligence";

const heading = "Campaign ICP";

/** Keep the reviewed website profile visible in the campaign brief as well as in buyerIcp. */
export function campaignDescription(notes: string, value: unknown): string {
  const buyer = confirmedBuyer(value);
  if (!buyer) return notes.trim();
  const cleanNotes = notes.split(/(?:^|\n\n)Campaign ICP\n/)[0].trim();
  const rows = [
    heading,
    `Offer: ${buyer.productSummary}`,
    buyer.targetIndustries.length ? `Industries: ${buyer.targetIndustries.join(", ")}` : "",
    buyer.companySize ? `Company size: ${buyer.companySize}` : "",
    buyer.targetRegions.length ? `Regions: ${buyer.targetRegions.join(", ")}` : "",
    buyer.targetTitles.length ? `Buyer titles: ${buyer.targetTitles.join(", ")}` : "",
    buyer.painPoints.length ? `Pain points: ${buyer.painPoints.join(", ")}` : "",
    buyer.buyingSignals.length ? `Buying signals: ${buyer.buyingSignals.join(", ")}` : "",
    buyer.website ? `Website: ${buyer.website}` : "",
  ].filter(Boolean);
  return [cleanNotes, rows.join("\n")].filter(Boolean).join("\n\n");
}
