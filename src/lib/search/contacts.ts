import "server-only";
import { providerRequest, ProviderError } from "@/lib/reliability";
import { companySite } from "../research/urls";

export function integrationRequest(provider: "apollo" | "lusha", scope: string, task: string, url: string, init: RequestInit) {
  return providerRequest({ provider, scope, task, signal: init.signal ?? undefined, notFound: [404] }, url, init,
    (data, res) => Response.json(data ?? {}, { status: res.status }))
    .catch((error: ProviderError) => Response.json({}, { status: error.status >= 400 && error.status < 600 ? error.status : 503 }));
}

const normalize = (s?: string | null) => s?.trim().toLowerCase().replace(/\s+/g, " ") || "";
function number(value: unknown) {
  if (typeof value !== "string") return;
  const cleaned = value.replace(/[ ()-]/g, "");
  if (/^\+[1-9]\d{6,14}$/.test(cleaned)) return cleaned;
}
type Contact = { name: string; company: string | null; website: string | null; email: string | null };
export async function backupPhone(p: Contact, key: string | null, scope: string) {
  const parts = p.name.trim().split(/\s+/);
  if (!p.company || parts.length < 2) return null;
  const domain = companySite(p.website)?.hostname.replace(/^www\./, "");
  if (key) {
    type Match = { fullName?: string; company?: { name?: string; domain?: string };
      phones?: { number?: string; doNotCall?: boolean; type?: string }[]; error?: { code?: string } };
    const match = await providerRequest({ provider: "lusha", scope, task: "contact", notFound: [404] },
      "https://api.lusha.com/v3/contacts/search-and-enrich", {
        method: "POST", headers: { api_key: key, "content-type": "application/json" },
        body: JSON.stringify({ contacts: [{ firstName: parts[0], lastName: parts.slice(1).join(" "), companyName: p.company,
          companyDomain: domain }], reveal: ["phones"] }),
      }, data => (data as { results?: Match[] } | null)?.results?.[0]).catch(() => null);
    if (match?.error?.code === "COMPLIANCE_RESTRICTED" || match?.phones?.some(phone => phone.doNotCall)) return null;
    if (match && normalize(match.fullName) === normalize(p.name) && (normalize(match.company?.name) === normalize(p.company) ||
      (domain && domain === normalize(match.company?.domain)))) {
      const phone = match.phones?.filter(row => !/company|switchboard/i.test(row.type || "")).map(row => number(row.number)).find(Boolean);
      if (phone) return { phone, provider: "lusha" };
    }
  }
  const pdl = process.env.PDL_API_KEY?.trim();
  if (!pdl) return null;
  const url = new URL("https://api.peopledatalabs.com/v5/person/enrich");
  url.search = new URLSearchParams({ name: p.name, company: p.company, min_likelihood: "8", ...(p.email && { email: p.email }) }).toString();
  type Person = { full_name?: string; job_company_name?: string; mobile_phone?: string; phone_numbers?: string[] };
  const result = await providerRequest({ provider: "pdl", task: "contact", notFound: [404] }, url,
    { headers: { "X-Api-Key": pdl } }, data => (data as { data?: Person } | null)?.data).catch(() => null);
  if (result && normalize(result.full_name) === normalize(p.name) && normalize(result.job_company_name) === normalize(p.company)) {
    const phone = number(result.mobile_phone) || result.phone_numbers?.map(number).find(Boolean);
    if (phone) return { phone, provider: "pdl" };
  }
  return null;
}
