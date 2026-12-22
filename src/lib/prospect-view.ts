import type { ResearchBrief, ResearchSource } from "@/lib/types";

export type LedgerStatus = "observed" | "inferred" | "gap";

export type LedgerItem = {
  id: string;
  status: LedgerStatus;
  claim: string;
  href?: string;
  host?: string;
  date?: string;
  meta?: string;
};

export type BriefLedger = {
  whyNow: LedgerItem[];
  observed: LedgerItem[];
  inferred: LedgerItem[];
  gaps: LedgerItem[];
};

export function safePublicUrl(value: string | null | undefined): string | null {
  try {
    if (typeof value !== "string") return null;
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function hostOf(value: string | null | undefined): string {
  const url = safePublicUrl(value);
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function fitTier(score: number): { letter: "A" | "B" | "C" | "—"; label: string } {
  if (score >= 85) return { letter: "A", label: "Fit A" };
  if (score >= 70) return { letter: "B", label: "Fit B" };
  if (score > 0) return { letter: "C", label: "Fit C" };
  return { letter: "—", label: "Not scored" };
}

export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "recently";
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "recently";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(time).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalise(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

const CITATION_FIELDS = ["whyCallNow", "triggerEvents.", "accountFacts.", "scoreReasoning", "icebreakers.", "bestTimeToCall", "pitchAngle"];

function citationRank(key: string): number {
  const index = CITATION_FIELDS.findIndex((prefix) => key === prefix || key.startsWith(prefix));
  return index === -1 ? CITATION_FIELDS.length : index;
}

/**
 * Turns the brief's citation map and source list into one ledger:
 * OBSERVED claims carry their source, INFERRED statements are the model's own
 * reading, and GAPs are what the seller still has to confirm before writing.
 */
export function buildBriefLedger(
  brief: ResearchBrief | null,
  sources: ResearchSource[],
  options: { hasEmail: boolean },
): BriefLedger {
  const observed: LedgerItem[] = [];
  const inferred: LedgerItem[] = [];
  const gaps: LedgerItem[] = [];
  const seen = new Set<string>();
  let sequence = 0;

  const sourceByUrl = new Map<string, ResearchSource>();
  for (const source of sources) {
    const url = safePublicUrl(source?.url);
    if (url && !sourceByUrl.has(url)) sourceByUrl.set(url, source);
  }

  function push(list: LedgerItem[], item: Omit<LedgerItem, "id">) {
    const claim = textValue(item.claim);
    const key = normalise(claim);
    if (!claim || !key || seen.has(key)) return;
    seen.add(key);
    sequence += 1;
    list.push({ ...item, claim, id: `ledger-${sequence}` });
  }

  function sourceLocation(urls: string[]) {
    const valid = urls.map(safePublicUrl).filter((url): url is string => Boolean(url));
    const href = valid[0];
    const source = href ? sourceByUrl.get(href) : undefined;
    return {
      href: href ?? undefined,
      host: (textValue(source?.host) || hostOf(href)).replace(/^www\./, "") || undefined,
      date: textValue(source?.date) || undefined,
    };
  }

  const citations = brief?.claimCitations ?? {};
  const citedKeys = Object.keys(citations)
    .filter((key) => Array.isArray(citations[key]) && citations[key].length > 0)
    .sort((a, b) => citationRank(a) - citationRank(b));

  for (const key of citedKeys) {
    for (const citation of citations[key]) {
      const claim = textValue(citation?.claim);
      const location = sourceLocation(Array.isArray(citation?.sourceUrls) ? citation.sourceUrls : []);
      if (!claim || !location.href) continue;
      push(observed, { status: "observed", claim, ...location });
    }
  }

  if (brief) {
    const whyCallNow = textValue(brief.whyCallNow);
    const whyCallNowCited = citedKeys.some((key) => key === "whyCallNow");
    if (whyCallNow && !whyCallNowCited) {
      if (/^no (verified|recent)/i.test(whyCallNow)) {
        push(gaps, { status: "gap", claim: whyCallNow, meta: "No trigger found" });
      } else {
        push(inferred, { status: "inferred", claim: whyCallNow, meta: "AI assessment" });
      }
    }

    const triggers = Array.isArray(brief.triggerEvents) ? brief.triggerEvents : [];
    triggers.forEach((trigger, index) => {
      const claim = textValue(trigger);
      if (!claim || citations[`triggerEvents.${index}`]?.length) return;
      push(inferred, { status: "inferred", claim, meta: "AI summary" });
    });

    const facts = Array.isArray(brief.accountFacts) ? brief.accountFacts : [];
    facts.forEach((fact, index) => {
      const claim = textValue(fact);
      if (!claim || citations[`accountFacts.${index}`]?.length) return;
      push(inferred, { status: "inferred", claim, meta: "AI summary" });
    });

    const scoreReasoning = textValue(brief.scoreReasoning);
    if (scoreReasoning && !citations.scoreReasoning?.length) {
      push(inferred, { status: "inferred", claim: scoreReasoning, meta: "Fit assessment" });
    }

    if (brief.constraintCheck) {
      const check = brief.constraintCheck;
      const reasons = (check.reasons ?? []).map(textValue).filter(Boolean);
      if (check.verified) {
        const evidence = (check.sources ?? []).map((source) => safePublicUrl(source?.url)).find(Boolean);
        push(observed, {
          status: "observed",
          claim: reasons[0] || "Company size and profile verified against your ICP",
          href: evidence ?? undefined,
          host: evidence ? hostOf(evidence) : undefined,
        });
      } else {
        const list = reasons.length ? reasons : ["Company requirement not verified against your ICP"];
        for (const reason of list) push(gaps, { status: "gap", claim: reason, meta: "Needs verification" });
      }
    }

    if (brief.generationMode === "evidence-only") {
      push(gaps, { status: "gap", claim: "Preliminary source-only brief — AI analysis has not run yet.", meta: "Refresh research" });
    }

    if (!brief.recentSignal && !citations.triggerEvents) {
      push(gaps, { status: "gap", claim: "No dated public trigger surfaced — confirm timing on the call.", meta: "No trigger found" });
    }
  }

  if (!options.hasEmail) {
    push(gaps, { status: "gap", claim: "No email address on file — find and verify one before outreach.", meta: "No email" });
  }

  const whyNow = [...observed, ...inferred];
  return { whyNow, observed, inferred, gaps };
}
