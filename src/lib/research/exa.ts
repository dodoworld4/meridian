import "server-only";

import { z } from "zod";
import { combinePages, item, runSearch } from "./request";
import type { ResearchProspectInput, SearchOptions } from "./types";
import { companySite, excludedDomains } from "./urls";

const response = z.object({ results: z.array(z.object({
  url: z.string(),
  title: z.string().nullish(),
  publishedDate: z.string().nullish(),
  highlights: z.array(z.string()).nullish(),
})) });

export function search(prospect: ResearchProspectInput, options?: SearchOptions) {
  return runSearch("exa", prospect, options, async ({ request }) => {
    const { icp } = prospect;
    const profile = [
      icp?.targetIndustries?.slice(0, 4).join(", ") || prospect.industry,
      icp?.targetTitles?.slice(0, 4).join(", ") || prospect.title,
      icp?.targetRegions?.slice(0, 4).join(", ") || prospect.location,
      icp?.companySize || prospect.companySize,
      icp?.buyingSignals?.slice(0, 3).join(", "),
    ].filter(Boolean).join(". ").slice(0, 500);
    const domain = companySite(prospect.website)?.hostname;
    const company = prospect.company || domain;
    const identity = [prospect.name, prospect.title, company, prospect.industry, domain !== company ? domain : null]
      .filter(Boolean).join(" ").slice(0, 350);
    const searches: { query: string; objective: string }[] = [];
    if (options?.query) searches.push({
      query: options.query,
      objective: "Find public evidence for Meridian's sales research. Rank pages that directly answer the query and surface named people, company facts, and dated signals where available.",
    });
    if (!options?.query && identity) searches.push({
      query: `Public leadership bios, company profiles and recent announcements for ${identity}`,
      objective: "Gather evidence for a sales call brief. Rank official team and company pages first. Surface the prospect's role and attributable company updates. Exclude unrelated people and companies with similar names.",
    });
    if (!options?.query && (company || profile)) searches.push({
      query: `Companies and named decision-makers ${company ? `similar to ${company} ` : ""}matching this target profile: ${profile || identity}`,
      objective: "Find evidence for ICP discovery and lookalike search. Rank public company and team sites, industry directories, and conference speaker bios with named decision-makers. Surface company names, roles, and facts that establish fit.",
    });
    if (!searches.length) return { items: [], error: "No search query, prospect identity, or ICP" };
    const startPublishedDate = options?.recencyDays
      ? new Date(Date.now() - options.recencyDays * 86_400_000).toISOString()
      : undefined;
    const results = await Promise.allSettled(searches.map(({ query, objective }) => request("https://api.exa.ai/search", {
      method: "POST",
      headers: { "x-api-key": process.env.EXA_API_KEY!.trim(), "content-type": "application/json" },
      body: JSON.stringify({
        query,
        objective,
        type: "auto",
        contents: { highlights: true },
        excludeDomains: excludedDomains.flatMap(domain => [domain, `*.${domain}`]),
        startPublishedDate,
      }),
    }, response.parse)));
    return combinePages(results, page => page.results.flatMap(hit =>
      item(hit.url, hit.title ?? undefined, hit.highlights?.join(" "), hit.publishedDate ?? undefined)));
  });
}
