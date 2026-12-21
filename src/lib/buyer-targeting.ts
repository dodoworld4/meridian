import type { BuyerIcp } from "./campaign-intelligence";
import { FILTER_GEOGRAPHIES, FILTER_INDUSTRIES, type CampaignFilters } from "./filters";

const seniorities: [RegExp, string][] = [
  [/\b(?:chief|c[a-z]{1,3}o|c-suite)\b/i, "C-Suite (CEO, CTO, CFO, COO, CRO)"],
  [/\bfounder\b/i, "Founder / Co-Founder"],
  [/\b(?:owner|(?<!vice )president)\b/i, "President / Owner"],
  [/\b(?:[es]vp|(?:senior|executive) vice president)\b/i, "EVP / SVP"],
  [/\b(?:vp|(?<!senior )(?<!executive )vice president)\b/i, "VP / Vice President"],
  [/\bdirector\b/i, "Director"], [/\bhead\b/i, "Head of Department"],
  [/\bmanager\b/i, "Manager"], [/\blead\b/i, "Team Lead"],
];
const personas: [RegExp, string][] = [
  [/\b(?:sales|revenue|cro|revops|business development)\b/i, "Sales & Revenue Leaders"],
  [/\b(?:marketing|growth|cmo|demand generation)\b/i, "Marketing Leaders"],
  [/\b(?:finance|financial|cfo|accounting|controller)\b/i, "Finance Leaders"],
  [/\b(?:engineering|cto|technology|developer)\b/i, "Engineering Leaders"],
  [/\bproduct\b/i, "Product Leaders"],
  [/\b(?:coo|(?<!sales )(?<!people )(?<!revenue )operations|operating)\b/i, "Operations Leaders"],
  [/\b(?:hr|chro|human resources|people|talent|recruiting)\b/i, "HR & People Leaders"],
  [/\b(?:it|cio|ciso|security|information)\b/i, "IT & Security Leaders"],
  [/\b(?:customer success|support)\b/i, "Customer Success & Support"],
  [/\b(?:data|analytics)\b/i, "Data & Analytics Leaders"],
  [/\b(?:legal|compliance|counsel)\b/i, "Legal & Compliance"],
  [/\b(?:procurement|purchasing)\b/i, "Procurement & Purchasing"],
];
const unique = (values: string[]) => [...new Set(values)];
function canonical(value: string, choices: string[], aliases: Record<string, string>) {
  const key = value.toLowerCase();
  return choices.find(c => c.toLowerCase() === key) || aliases[key] || value;
}
export function buyerTargeting(buyer: BuyerIcp) {
  const match = (rules: typeof personas) => rules.flatMap(([pattern, label]) =>
    buyer.targetTitles.some(title => pattern.test(title)) ? [label] : []);
  const filters: CampaignFilters = {
    industries: unique(buyer.targetIndustries.map(v => canonical(v, FILTER_INDUSTRIES, {
      saas: "SaaS & Technology", software: "SaaS & Technology", "b2b saas": "SaaS & Technology",
      education: "Education & EdTech", retail: "Retail & E-commerce", banking: "Financial Services",
    }))),
    geographies: unique(buyer.targetRegions.map(v => canonical(v, FILTER_GEOGRAPHIES, {
      usa: "United States", us: "United States", "u.s.": "United States", uk: "United Kingdom",
      "asia pacific": "APAC", "latin america": "LATAM", global: "Global / Remote",
    }))),
    seniorities: match(seniorities),
    personas: match(personas),
  };
  return {
    filters,
    notes: [buyer.productSummary, buyer.companySize && "Company size: " + buyer.companySize,
      buyer.targetTitles.length && "Buyer titles: " + buyer.targetTitles.join(", "),
      buyer.painPoints.length && "Pain points: " + buyer.painPoints.join(", ")].filter(Boolean).join("\n"),
    signals: buyer.buyingSignals.join("\n"),
  };
}

type Fields = ReturnType<typeof buyerTargeting>;

// Replace only the values supplied by the previous confirmation. Keep manual additions.
export function fillTargeting(current: Fields, next: Fields, previous?: Fields): Fields {
  const merge = (key: keyof CampaignFilters) => {
    const manual = current.filters[key].filter(value => !previous?.filters[key].includes(value));
    return unique([...manual, ...next.filters[key]]).slice(0, 14);
  };
  const lines = (key: "notes" | "signals") => {
    const old = previous?.[key].split("\n") || [];
    const manual = current[key].split("\n").filter(line => !old.includes(line));
    return [...manual, ...next[key].split("\n").filter(line => !manual.includes(line))].join("\n").trim();
  };
  return { notes: lines("notes"), signals: lines("signals"),
    filters: { industries: merge("industries"), geographies: merge("geographies"),
      seniorities: merge("seniorities"), personas: merge("personas") } };
}

// Preserve precise titles and industries unless the user changes their mapped filters.
export function effectiveBuyer(buyer: BuyerIcp, fields: Fields): BuyerIcp {
  const original = buyerTargeting(buyer).filters;
  const same = (key: keyof CampaignFilters) => fields.filters[key].length === original[key].length &&
    fields.filters[key].every(v => original[key].includes(v));
  const roles = fields.filters.personas.map(p => p.split(/ & | \/ | Leaders/)[0]);
  const levels = fields.filters.seniorities.map(s => s.split(/ \/ | \(/)[0].replace("Head of Department", "Head of"));
  const titles = roles.length && levels.length ? levels.flatMap(level => roles.map(role => level + " " + role)) : [...roles, ...levels];
  return { ...buyer,
    targetIndustries: same("industries") ? buyer.targetIndustries : fields.filters.industries.slice(0, 10),
    targetRegions: same("geographies") ? buyer.targetRegions : fields.filters.geographies.slice(0, 10),
    targetTitles: same("personas") && same("seniorities") ? buyer.targetTitles : titles.slice(0, 10),
    buyingSignals: fields.signals.split(/\n+/).map(v => v.trim().slice(0, 110)).filter(Boolean).slice(0, 10),
  };
}
