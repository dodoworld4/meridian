import "server-only";
import { z } from "zod";
import { item, runSearch } from "../research/request";
import type { SearchProvider } from "../research/types";
import { excludedDomains } from "../research/urls";

const response = z.object({ results: z.array(z.object({
  url: z.string(), title: z.string().nullish(), content: z.string().nullish(), published_date: z.string().nullish(),
})) });

export const search: SearchProvider = (prospect, options) => runSearch("tavily", prospect, options, async ({ request }) => {
  const query = options?.query || [prospect.name, prospect.company, prospect.title].filter(Boolean).join(" ");
  if (!query) return { items: [], error: "No search terms" };
  const page = await request("https://api.tavily.com/search", {
    method: "POST", headers: { authorization: "Bearer " + process.env.TAVILY_API_KEY!.trim(), "content-type": "application/json" },
    body: JSON.stringify({ query: query.slice(0, 400), topic: options?.task === "news" ? "news" : "general",
      max_results: options?.probe ? 1 : 8, include_published_date: true, exclude_domains: excludedDomains,
      ...(options?.recencyDays && { start_date: new Date(Date.now() - options.recencyDays * 86400000).toISOString().slice(0, 10) }),
    }),
  }, response.parse);
  return { items: page.results.flatMap(r => item(r.url, r.title ?? undefined, r.content ?? r.title ?? undefined, r.published_date ?? undefined)) };
});
