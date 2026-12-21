export const excludedDomains = ["linkedin.com", "linkedin.cn", "lnkd.in", "licdn.com"];

export function isLinkedInHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return excludedDomains.some(domain => host === domain || host.endsWith(`.${domain}`));
}

export function publicResearchUrl(value: string | undefined | null, base?: string): URL | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value, base);
    const host = url.hostname.replace(/\.$/, "");
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port ||
      !host.includes(".") || !/[a-z]/i.test(host) || /(?:\.(?:local|localhost|internal|test|invalid))$/i.test(host) ||
      isLinkedInHost(host)) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export function companySite(website: string | undefined | null): URL | null {
  if (!website?.trim()) return null;
  const trimmed = website.trim();
  return publicResearchUrl(/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
}

export function canonicalUrlKey(url: URL) {
  const params = new URLSearchParams(url.search);
  for (const key of Array.from(params.keys())) {
    if (/^(utm_.*|gclid|fbclid|msclkid|mc_eid|mc_cid)$/i.test(key)) params.delete(key);
  }
  params.sort();
  return `${url.hostname.replace(/^www\./, "").replace(/\.$/, "")}${url.pathname.replace(/\/+$/, "")}?${params}`;
}
