import "server-only";

import { z } from "zod";
import { combinePages, item, runSearch } from "./request";
import type { ResearchProspectInput, SearchOptions } from "./types";
import { canonicalUrlKey, companySite, publicResearchUrl } from "./urls";

const response = z.object({
  success: z.literal(true),
  data: z.object({
    markdown: z.string().nullish(),
    links: z.array(z.string()).nullish(),
    metadata: z.object({
      title: z.string().nullish(),
      url: z.string().nullish(),
      sourceURL: z.string().nullish(),
      statusCode: z.number().nullish(),
      publishedTime: z.string().nullish(),
      "article:published_time": z.string().nullish(),
    }).optional(),
  }),
});

const sections = [
  { path: "/careers", match: /\b(careers?|jobs|join-us|work-with-us)\b/i },
  { path: "/blog", match: /\b(blog|insights|articles)\b/i },
  { path: "/press", match: /\b(press|newsroom|news|media)\b/i },
];

export function search(prospect: ResearchProspectInput, options?: SearchOptions) {
  return runSearch("firecrawl", prospect, options, async ({ request, signal }) => {
    const site = companySite(prospect.website);
    if (!site) return { items: [], error: "No supported company website" };
    const home = new URL(site.origin);
    const rootHost = home.hostname.replace(/^www\./, "");
    const onCompanySite = (url: URL | null): url is URL =>
      Boolean(url && (url.hostname === rootHost || url.hostname.endsWith(`.${rootHost}`)));
    const scrape = async (page: URL, homepage = false) => {
      const pageSignal = homepage ? AbortSignal.any([signal, AbortSignal.timeout(3_500)]) : signal;
      const payload = await request("https://api.firecrawl.dev/v2/scrape", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.FIRECRAWL_API_KEY!.trim()}`, "content-type": "application/json" },
        body: JSON.stringify({
          url: page.href,
          formats: homepage ? ["markdown", "links"] : ["markdown"],
          onlyMainContent: !homepage,
          timeout: homepage ? 3_000 : 6_000,
          blockAds: true,
        }),
      }, response.parse, pageSignal);
      const { data } = payload;
      const target = publicResearchUrl(data.metadata?.url || data.metadata?.sourceURL || page.href);
      if (!onCompanySite(target) || (data.metadata?.statusCode ?? 200) >= 400) return { links: [], items: [] };
      return {
        links: (data.links || []).map(link => publicResearchUrl(link, target.href)).filter(onCompanySite),
        items: item(target.href, data.metadata?.title ?? undefined, data.markdown ?? undefined,
          data.metadata?.publishedTime || data.metadata?.["article:published_time"] || undefined),
      };
    };

    const [landing] = await Promise.allSettled([scrape(home, true)]);
    const links = landing.status === "fulfilled" ? landing.value.links : [];
    const urls = options?.sitePaths
      ? options.sitePaths.slice(0, 3).map(path => publicResearchUrl(path, home.href)).filter(onCompanySite)
      : sections.map(({ path, match }) => links
      .filter(url => match.test(url.pathname) || match.test(url.hostname.split(".")[0]))
      .sort((a, b) => a.pathname.length - b.pathname.length)[0] || new URL(path, home));
    if (site.pathname !== "/") urls.push(site);
    const unique = new Map(urls.map(url => [canonicalUrlKey(url), url]));
    unique.delete(canonicalUrlKey(home));
    return combinePages([landing, ...await Promise.allSettled(Array.from(unique.values(), url => scrape(url)))], page => page.items);
  });
}
