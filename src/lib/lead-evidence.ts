import type { IcpAnalysis, ProspectCandidate } from "./types";
import type { SearchHit } from "./research/web-search";
import { publicResearchUrl } from "./research/urls";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const namePattern = "[A-Z][\\p{L}'’.-]+(?:\\s+[A-Z][\\p{L}'’.-]+){1,3}";
const orgPattern = "[A-Z][\\p{L}0-9&'.-]+(?:\\s+[A-Z][\\p{L}0-9&'.-]+){0,4}";

function rolePattern(titles: string[]) {
  const senior = "(?:SVP|EVP|VP|(?:senior |executive )?vice president)";
  const roles = titles.filter(Boolean).slice(0, 8).map(title => {
    const words = title.trim().split(/\s+/).filter(w => !/^of$/i.test(w));
    if (!words.length) return "";
    const first = words[0];
    const rest = words.slice(1).map(escape).join("\\s+");
    if (/^(?:[se]?vp|vice)$/i.test(first) && rest) return senior + "\\s+(?:of\\s+)?(?:(?:global|regional|international)\\s+)?" + rest;
    return words.map(escape).join("\\s+");
  }).filter(Boolean);
  return roles.length ? `(?:${roles.join("|")})` : "(?:CEO|CTO|CFO|CRO|Founder|President|Managing Director)";
}

/** Extract only relationships explicitly written together in a public result. */
export function evidenceLeads(hits: SearchHit[], icp: IcpAnalysis) {
  const role = rolePattern(icp.targetTitles);
  const patterns = [
    new RegExp(`(${namePattern})\\s*[,–—-]\\s*(${role})\\s+(?:at|of|for)\\s+(${orgPattern})`, "u"),
    new RegExp(`(${namePattern})\\s+(?:is|serves as|joins as|appointed as)\\s+(?:the\\s+)?(${role})\\s+(?:at|of|for)\\s+(${orgPattern})`, "u"),
  ];
  const verbs = "(?:[Aa]ppoints|[Nn]ames|[Hh]ires|[Ww]elcomes|[Pp]romotes)";
  const appointment = new RegExp(`^(${orgPattern})\\s+${verbs}\\s+(${namePattern})\\s+as\\s+(${role})(?=\\s|[|,.;]|$)`, "u");
  const asRole = new RegExp(`(?:[Ww]ith|${verbs})\\s+(${namePattern})\\s+as\\s+(${role})(?=\\s|[|,.;]|$)`, "u");
  const people: ProspectCandidate[] = [];
  const accounts = new Set<string>();
  const seen = new Set<string>();
  for (const hit of hits) {
    const url = publicResearchUrl(hit.url);
    if (!url) continue;
    const title = hit.name;
    const suffix = title.match(new RegExp(`\\|\\s*(${orgPattern})\\s*$`, "u"))?.[1];
    const hostMatches = (company: string) => {
      const stem = url.hostname.replace(/^www\./, "").split(".")[0].toLowerCase();
      return stem === company.toLowerCase().replace(/[^a-z0-9]/g, "");
    };
    if (suffix && hostMatches(suffix)) accounts.add(suffix);
    for (const text of [title, hit.snippet]) {
      let match = patterns.map(p => text.match(p)).find(Boolean);
      let name = match?.[1], titleRole = match?.[2], company = match?.[3];
      if (!match) {
        const a = text.match(appointment);
        if (a) { company = a[1]; name = a[2]; titleRole = a[3]; }
        else {
          const b = text.match(asRole);
          const companyAnnouncement = suffix && text.startsWith(suffix + " ") &&
            /^(?:expands|announces|welcomes|appoints|names|hires|promotes)\b/i.test(text.slice(suffix.length + 1));
          if (b && suffix && hostMatches(suffix) && companyAnnouncement) { name = b[1]; titleRole = b[2]; company = suffix; }
        }
      }
      if (!name || !titleRole || !company) continue;
      const key = `${name}|${company}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key); accounts.add(company);
      people.push({
        name, title: titleRole, company, sourceUrl: url.href,
        website: hostMatches(company) ? url.origin : undefined,
        whyMatch: `Public source identifies ${name} as ${titleRole} at ${company}. Industry, region and other ICP criteria remain unverified.`,
      });
      break;
    }
  }
  return { accounts: [...accounts], people };
}
