import type { IcpAnalysis } from "@/lib/types";

export const providers = ["exa", "brave", "firecrawl"] as const;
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

export interface ResearchItem {
  title: string;
  url: string;
  snippet: string;
  publishedAt: string | null;
}

export interface SearchResult {
  source: ResearchProvider;
  items: ResearchItem[];
  error?: string;
}

export interface SearchOptions {
  retry?: boolean;
  query?: string;
  recencyDays?: number;
  sitePaths?: string[];
}
