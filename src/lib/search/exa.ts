import "server-only";

import { z } from "zod";
import { combinePages, item, runSearch } from "../research/request";
import type { ResearchProspectInput, SearchOptions } from "../research/types";
import { companySite, excludedDomains } from "../research/urls";

const response = z.object({ results: z.array(z.object({
  url: z.string(),
  title: z.string().nullish(),
  publishedDate: z.string().nullish(),
  text: z.string().nullish(),
  highlights: z.array(z.string()).nullish(),
})) });

export function search(prospect: ResearchProspectInput, options?: SearchOptions) {
  return runSearch("exa", prospect, options, async ({ request }) => {
    const domain = companySite(prospect.website)?.hostname;
    const company = prospect.company || domain;
    const identity = [prospect.name, prospect.title, company, prospect.industry, domain !== company ? domain : null]
      .filter(Boolean).join(" ").slice(0, 350);
    const headers = { "x-api-key": process.env.EXA_API_KEY!.trim(), "content-type": "application/json" };
    if (options?.task === "website" && domain) {
      const site = companySite(prospect.website)!;
      const urls = [site.href, ...(options.sitePaths ?? []).map(path => new URL(path, site.origin)).filter(u => u.origin === site.origin).map(u => u.href)];
      const contents = await request("https://api.exa.ai/contents", {
        method: "POST", headers, body: JSON.stringify({ urls, text: { maxCharacters: 4000 } }),
      }, response.parse);
      return { items: contents.results.flatMap(hit => item(hit.url, hit.title ?? undefined,
        hit.text || hit.highlights?.join(" "), hit.publishedDate ?? undefined)) };
    }
    const searches: { query: string; objective: string }[] = [];
    if (options?.query) searches.push({
      query: options.query,
      objective: "Prioritize sources that directly answer the query. Include names, current roles, employers, locations and dated facts where available.",
    });
    if (!options?.query && identity) searches.push({
      query: `Public leadership bios, company profiles and recent announcements for ${identity}`,
      objective: "Gather evidence for a sales call brief. Rank official team and company pages first. Surface the prospect's role and attributable company updates. Exclude unrelated people and companies with similar names.",
    });

    if (!searches.length) return { items: [], error: "No search query, prospect identity, or ICP" };
    const startPublishedDate = options?.recencyDays
      ? new Date(Date.now() - options.recencyDays * 86_400_000).toISOString()
      : undefined;
    const results = await Promise.allSettled(searches.map(({ query, objective }) => request("https://api.exa.ai/search", {
      method: "POST",
      headers,
      body: JSON.stringify({
        query,
        objective,
        type: "auto",
        contents: { highlights: true },
        ...(options?.domains?.length ? { includeDomains: options.domains } :
          { excludeDomains: excludedDomains.flatMap(domain => [domain, `*.${domain}`]) }),
        ...(options?.task === "news" && { category: "news" }),
        ...(options?.probe && { numResults: 1 }),
        startPublishedDate,
      }),
    }, response.parse)));
    return combinePages(results, page => page.results.flatMap(hit =>
      item(hit.url, hit.title ?? undefined, hit.text || hit.highlights?.join(" ") || (options?.task === "news" ? hit.title ?? undefined : undefined), hit.publishedDate ?? undefined)));
  });
}
