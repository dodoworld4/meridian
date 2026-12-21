type Page = { url: string; text: string };

const segments: Array<{ match: RegExp; industry: string }> = [
  { match: /\b(?:hospitals?|healthcare providers?|clinics?|health systems?)\b/i, industry: "Healthcare" },
  { match: /\b(?:banks?|financial institutions?|insurers?|insurance companies)\b/i, industry: "Financial services" },
  { match: /\b(?:manufacturers?|manufacturing companies)\b/i, industry: "Manufacturing" },
  { match: /\b(?:retailers?|retail businesses|ecommerce brands|e-commerce brands)\b/i, industry: "Retail" },
  { match: /\b(?:software companies|SaaS companies|SaaS businesses)\b/i, industry: "Software" },
  { match: /\b(?:universities|schools|educational institutions)\b/i, industry: "Education" },
];
const roles: Array<{ match: RegExp; titles: string[]; pain: string }> = [
  { match: /\b(?:sales teams?|sales leaders?|sales executives|revenue teams?|sales operations)\b/i,
    titles: ["VP of Sales", "Head of Sales", "Revenue Operations Lead"], pain: "Manual sales workflows" },
  { match: /\b(?:marketing teams?|marketing leaders?|marketers)\b/i,
    titles: ["VP of Marketing", "Head of Marketing"], pain: "Marketing workflow efficiency" },
  { match: /\b(?:HR teams?|human resources teams?|people teams?|recruiters)\b/i,
    titles: ["Head of HR", "Chief People Officer"], pain: "People operations efficiency" },
  { match: /\b(?:finance teams?|finance leaders?|accounting teams?)\b/i,
    titles: ["CFO", "Head of Finance"], pain: "Finance workflow efficiency" },
  { match: /\b(?:IT teams?|security teams?|technology leaders?|engineering teams?)\b/i,
    titles: ["CTO", "Head of IT"], pain: "Technology workflow efficiency" },
];

function clean(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "")
    .replace(/[#*_>`]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Build a conservative, editable draft from published website wording. */
export function websiteProfileFromText(pages: Page[]) {
  const candidates = pages.flatMap(page => {
    const text = clean(page.text);
    return (text.match(/[^.!?]+[.!?](?=\s|$)|[^.!?]+$/g) || []).map(sentence => ({
      sentence: sentence.trim(), url: page.url,
    }));
  }).filter(({ sentence }) => sentence.length >= 35 && sentence.length <= 350 &&
    !/\b(?:cookie policy|privacy policy|terms of service|all rights reserved|sign in|subscribe to|accept cookies)\b/i.test(sentence));
  const ranked = candidates.map(row => ({
    ...row,
    score: (/\b(?:we|our (?:platform|product|software|solution|service|team))\b/i.test(row.sentence) ? 3 : 0) +
      (/\b(?:helps?|provides?|builds?|offers?|enables?|develops?|platform|software|solutions?|services?)\b/i.test(row.sentence) ? 3 : 0) +
      (/\b(?:for|to|by)\b/i.test(row.sentence) ? 1 : 0),
  })).sort((a, b) => b.score - a.score);
  const offer = ranked.find(row => row.score >= 3);
  if (!offer) return null;
  const text = pages.map(page => clean(page.text)).join(" ");
  // Only infer an industry when the site explicitly describes it as a customer.
  const customerText = Array.from(text.matchAll(/\b(?:for|serves?|serving|customers include|used by|built for|designed for)\s+([^.!?;]{3,140})/gi),
    match => match[1]).join(" ");
  const industries = segments.filter(segment => segment.match.test(customerText)).map(segment => segment.industry);
  const buyers = roles.filter(role => role.match.test(customerText));
  return {
    productSummary: offer.sentence,
    targetIndustries: industries,
    targetRegions: [] as string[],
    targetTitles: Array.from(new Set(buyers.flatMap(role => role.titles))).slice(0, 10),
    companySize: "",
    painPoints: buyers.map(role => role.pain),
    buyingSignals: [] as string[],
  };
}
