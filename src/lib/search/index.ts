import "server-only";
import { search as exa } from "./exa";
import { search as brave } from "./brave";
import { search as firecrawl } from "./firecrawl";
import { search as tavily } from "./tavily";
import { researchSettings } from "../research/settings";
import { companySite } from "../research/urls";
import type { ResearchProvider, ResearchProspectInput, SearchOptions, SearchProvider, SearchResult } from "../research/types";

export type { RawSearchHit, SearchProvider } from "../research/types";
export const adapters: Record<ResearchProvider, SearchProvider> = { exa, brave, firecrawl, tavily };

// Order matters for waterfall lookups. News, general queries and account evidence
// run concurrently, while thin prospect evidence gets a separate scrape budget.
export async function searchSources(prospect: ResearchProspectInput, options: SearchOptions) {
  const site = companySite(prospect.website);
  const task = options.task ?? "web";
  const results: SearchResult[] = [];
  async function wave(...sources: ResearchProvider[]) {
    const eligible = sources.filter(source => researchSettings.providers[source].enabled && (source !== "firecrawl" || site));
    const rows = await Promise.allSettled(eligible.map(source => adapters[source](prospect, options)));
    results.push(...rows.map((row, i) => row.status === "fulfilled" ? row.value :
      { source: eligible[i], items: [], error: "Provider unavailable" }));
  }
  const useful = () => new Set(results.flatMap(r => r.items.filter(hit => {
    const host = new URL(hit.url).hostname.replace(/^www\./,"");
    if (task === "website") return host === site?.hostname.replace(/^www\./,"") && hit.snippet.length >= 220;
    if (task === "research") return host === site?.hostname.replace(/^www\./,"") ||
      [prospect.company, prospect.name].some(term => term && (hit.title + " " + hit.snippet).toLowerCase().includes(term.toLowerCase()));
    return true;
  }).map(h => h.url))).size;
  if (task === "website") {
    for (const source of ["firecrawl", "exa", "brave"] as const) {
      await wave(source);
      if (useful()) break;
    }
    if (!useful()) await wave("tavily");
  } else if (task === "discovery") {
    // Lead discovery fans out across every configured provider at once so one
    // index's popular results cannot crowd out the rest of the accessible web.
    // The company-site scrape joins the same wave instead of adding a second
    // sequential hop. `wave` skips Firecrawl when there is no company site.
    await wave("exa", "brave", "tavily", "firecrawl");
  } else if (task === "research") {
    await wave("exa", "brave", "tavily");
    if (useful() < 4) await wave("firecrawl");
  } else if (task === "target") await wave("firecrawl", "exa", "brave", "tavily");
  else await wave("exa", "brave", "tavily");
  return results;
}
