import type { MetadataRoute } from "next";
import { researchNavigation } from "@/lib/research-navigation";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const entries: Array<{ path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }> = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    ...researchNavigation.map(({ slug }) => ({
      path: "/research/" + slug,
      priority: slug === "product" ? 0.9 : 0.8,
      changeFrequency: "weekly" as const,
    })),
    { path: "/connect/chatgpt", priority: 0.5, changeFrequency: "monthly" },
    { path: "/security", priority: 0.3, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  ];
  return entries.map(({ path, priority, changeFrequency }) => ({
    url: new URL(path, siteUrl).href,
    lastModified,
    changeFrequency,
    priority,
  }));
}
