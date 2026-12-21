import "server-only";

import { z } from "zod";
import { item, runSearch } from "./request";
import type { ResearchProspectInput, SearchOptions } from "./types";
import { companySite, excludedDomains } from "./urls";

const resultPage = z.object({ results: z.array(z.object({
  title: z.string(),
  url: z.string(),
  description: z.string().nullish(),
  page_age: z.string().nullish(),
})) });
const response = z.object({ web: resultPage.optional(), news: resultPage.optional() });

export function search(prospect: ResearchProspectInput, options?: SearchOptions) {
  return runSearch("brave", prospect, options, async ({ request }) => {
    const company = prospect.company?.trim() || companySite(prospect.website)?.hostname || prospect.name;
    const terms = options?.query || (company && `"${company.replace(/"/g, "").slice(0, 140)}" (news OR funding OR hiring OR careers OR "product launch")`);
    if (!terms) return { items: [], error: "No search query, prospect, or company name" };
    const query = `${terms.slice(0, 470).split(/\s+/).slice(0, 65).join(" ")} ${excludedDomains.map(domain => `-site:${domain}`).join(" ")}`;
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    const params = new URLSearchParams({ q: query, count: "10", text_decorations: "false", country: "ALL" });
    if (options?.recencyDays) {
      const end = new Date();
      const start = new Date(end.getTime() - options.recencyDays * 86_400_000);
      params.set("freshness", `${start.toISOString().slice(0, 10)}to${end.toISOString().slice(0, 10)}`);
    } else if (!options?.query) {
      params.set("freshness", "pm");
    }
    url.search = params.toString();
    const page = await request(url, {
      headers: { "X-Subscription-Token": process.env.BRAVE_API_KEY!.trim(), accept: "application/json" },
    }, response.parse);
    return { items: [...(page.news?.results || []), ...(page.web?.results || [])].flatMap(hit =>
      item(hit.url, hit.title, hit.description ?? undefined, hit.page_age ?? undefined)) };
  });
}
