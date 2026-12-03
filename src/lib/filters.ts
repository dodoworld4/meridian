/* ------------------------------------------------------------------ */
/* Structured ICP filter taxonomy for campaign creation                 */
/* The SDR-grade dropdowns on Step 1 of the campaign wizard.            */
/* Values here are what the UI sends and what the AI treats as hard     */
/* targeting constraints during ICP analysis + lead sourcing.           */
/* ------------------------------------------------------------------ */

export interface CampaignFilters {
  industries: string[];
  seniorities: string[];
  personas: string[];
  geographies: string[];
}

export const EMPTY_FILTERS: CampaignFilters = {
  industries: [],
  seniorities: [],
  personas: [],
  geographies: [],
};

export const FILTER_INDUSTRIES: string[] = [
  "SaaS & Technology",
  "FinTech",
  "Financial Services",
  "Insurance",
  "Healthcare",
  "Pharma & Biotech",
  "Medical Devices",
  "Cybersecurity",
  "IT Services & MSP",
  "Manufacturing",
  "Industrial & Logistics",
  "Supply Chain & Procurement",
  "Retail & E-commerce",
  "Consumer Goods",
  "Education & EdTech",
  "HR Tech & Staffing",
  "Real Estate & PropTech",
  "Construction & Infrastructure",
  "Energy & Utilities",
  "Telecom",
  "Media & Entertainment",
  "Travel & Hospitality",
  "Legal Services",
  "Professional Services",
  "Marketing & Advertising Agencies",
  "Automotive & Mobility",
  "Agriculture & AgTech",
  "Government & Public Sector",
  "Nonprofit",
];

export const FILTER_SENIORITIES: string[] = [
  "C-Suite (CEO, CTO, CFO, COO, CRO)",
  "Founder / Co-Founder",
  "President / Owner",
  "EVP / SVP",
  "VP / Vice President",
  "Director",
  "Head of Department",
  "Manager",
  "Team Lead",
];

export const FILTER_PERSONAS: string[] = [
  "Sales & Revenue Leaders",
  "Marketing Leaders",
  "Finance Leaders",
  "Engineering Leaders",
  "Product Leaders",
  "Operations Leaders",
  "HR & People Leaders",
  "IT & Security Leaders",
  "Customer Success & Support",
  "Data & Analytics Leaders",
  "Legal & Compliance",
  "Procurement & Purchasing",
];

export const FILTER_GEOGRAPHIES: string[] = [
  "North America",
  "United States",
  "Canada",
  "Europe",
  "United Kingdom",
  "DACH (Germany, Austria, Switzerland)",
  "Nordics",
  "Benelux",
  "France",
  "Southern Europe",
  "Eastern Europe",
  "Middle East",
  "Africa",
  "APAC",
  "India",
  "Southeast Asia",
  "Australia & New Zealand",
  "LATAM",
  "Global / Remote",
];

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

export function hasAnyFilter(f?: Partial<CampaignFilters> | null): boolean {
  if (!f) return false;
  return (
    (f.industries?.length ?? 0) > 0 ||
    (f.seniorities?.length ?? 0) > 0 ||
    (f.personas?.length ?? 0) > 0 ||
    (f.geographies?.length ?? 0) > 0
  );
}

export function countFilters(f?: Partial<CampaignFilters> | null): number {
  if (!f) return 0;
  return (
    (f.industries?.length ?? 0) +
    (f.seniorities?.length ?? 0) +
    (f.personas?.length ?? 0) +
    (f.geographies?.length ?? 0)
  );
}

export function normalizeFilters(f?: Partial<CampaignFilters> | null): CampaignFilters {
  return {
    industries: f?.industries?.filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim()) ?? [],
    seniorities: f?.seniorities?.filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim()) ?? [],
    personas: f?.personas?.filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim()) ?? [],
    geographies: f?.geographies?.filter((v) => typeof v === "string" && v.trim()).map((v) => v.trim()) ?? [],
  };
}

/**
 * Compose the campaign brief from structured filters + optional free-form notes.
 * The composed text is stored in Campaign.brief so every downstream consumer
 * (ICP analysis, web sourcing, research, integrations sync) keeps working
 * without any changes.
 */
export function composeBrief(filters: CampaignFilters, notes?: string | null): string {
  const lines: string[] = [];
  if (notes && notes.trim()) lines.push(notes.trim());

  const filterLines: string[] = [];
  if (filters.industries.length) filterLines.push(`- Target industries: ${filters.industries.join(", ")}`);
  if (filters.seniorities.length) filterLines.push(`- Target seniority levels: ${filters.seniorities.join(", ")}`);
  if (filters.personas.length) filterLines.push(`- Target personas / functions: ${filters.personas.join(", ")}`);
  if (filters.geographies.length) filterLines.push(`- Target geographies: ${filters.geographies.join(", ")}`);

  if (filterLines.length) {
    if (lines.length) lines.push("");
    lines.push("Targeting filters selected in Meridian:");
    lines.push(...filterLines);
  }

  return lines.join("\n").trim();
}

/** Safe parse of Campaign.filtersJson. */
export function parseFiltersJson(raw?: string | null): CampaignFilters | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CampaignFilters>;
    if (!hasAnyFilter(parsed)) return null;
    return normalizeFilters(parsed);
  } catch {
    return null;
  }
}
