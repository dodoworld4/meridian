import type { ResearchItem, ResearchProspectInput, ResearchProvider, SearchResult } from "./types";
import { canonicalUrlKey, companySite, publicResearchUrl } from "./urls";

export interface RankedItem extends ResearchItem {
  providers: ResearchProvider[];
}

const days = 24 * 60 * 60 * 1_000;
const normalize = (text: string | null | undefined) => (text || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function rankEvidence(prospect: ResearchProspectInput, results: SearchResult[], query = "", now = Date.now()): RankedItem[] {
  const company = normalize(prospect.company);
  const name = normalize(prospect.name);
  const host = companySite(prospect.website)?.hostname.replace(/^www\./, "");
  const terms = new Set(normalize([
    query, prospect.title, prospect.industry, ...(prospect.icp?.buyingSignals || []),
  ].join(" ")).split(" ").filter(word => word.length > 3));

  // Short titles like CFO were excluded from the ordinary keyword score.
  const titleTerms = normalize(query).split(" ").filter(word => /^(?:c[a-z]{1,2}o|[se]?vp|hr)$/.test(word));
  const ranked = new Map<string, { item: RankedItem; score: number }>();
  for (const { source, items } of results) {
    for (const item of items) {
      const url = publicResearchUrl(item.url);
      if (!url) continue;
      const key = canonicalUrlKey(url);
      const text = ` ${normalize(`${item.title} ${item.snippet}`)} `;
      const words = new Set(text.trim().split(" "));
      const age = (now - Date.parse(item.publishedAt || "")) / days;
      const recency = Number.isFinite(age) && age >= 0 ? 4 / (1 + age / 30) : 0;
      const matchesHost = host && (url.hostname === host || url.hostname.endsWith(`.${host}`));
      const relevance = (matchesHost ? 7 : 0) + (company && text.includes(` ${company} `) ? 6 : 0) +
        (name && text.includes(` ${name} `) ? 4 : 0) + Math.min(3, Array.from(terms).filter(word => words.has(word)).length);
      const score = relevance + recency + (titleTerms.some(title => words.has(title)) ? 4 : 0);
      const existing = ranked.get(key);
      const providers = Array.from(new Set([...(existing?.item.providers || []), source]));
      if (existing && existing.score >= score) {
        existing.item.providers = providers;
      } else {
        ranked.set(key, { item: { ...item, providers }, score });
      }
    }
  }
  return Array.from(ranked.values()).sort((a, b) => b.score - a.score).map(({ item }) => item);
}
