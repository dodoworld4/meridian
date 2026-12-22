import type { IcpAnalysis } from "@/lib/types";

export const providers = ["exa", "brave", "firecrawl", "tavily"] as const;
export type ResearchProvider = (typeof providers)[number];

export interface ResearchProspectInput {
  id?: string;
  name?: string | null;
  title?: string | null;
  company?: string | null;
  location?: string | null;
  industry?: string | null;
  companySize?: string | null;
  website?: string | null;
  icp?: IcpAnalysis | null;
  recentSignal?: unknown;
}

export interface RawSearchHit {
  olderResults?: boolean;
  title: string;
  url: string;
  snippet: string;
  publishedAt: string | null;
}

export type ResearchItem = RawSearchHit;
export type SearchTask = "research" | "discovery" | "target" | "website" | "news" | "web" | "health";
export type SearchProvider = (prospect: ResearchProspectInput, options?: SearchOptions) => Promise<SearchResult>;

export interface SearchResult {
  source: ResearchProvider;
  items: ResearchItem[];
  error?: string;
}

export interface SearchOptions {
  task?: SearchTask;
  domains?: string[];
  pageOnly?: boolean;
  probe?: boolean;
  retry?: boolean;
  query?: string;
  recencyDays?: number;
  sitePaths?: string[];
}
