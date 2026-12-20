import { db } from "@/lib/db";

/* ------------------------------------------------------------------ */
/* Team-wide duplicate protection                                      */
/*                                                                     */
/* Leads live in one team-level pool per campaign. The same person may */
/* never enter the team pool twice, no matter which campaign or member */
/* they first arrived through (CSV, AI research, Apollo, Lusha).       */
/* Matching keys: email, LinkedIn URL, or name + company.              */
/* ------------------------------------------------------------------ */

const normalize = (value: string | null | undefined) => (value || "").trim().toLowerCase();
const nameCompanyKey = (name: string, company: string | null | undefined) =>
  `${normalize(name)}|${normalize(company)}`;

/** LinkedIn URLs match when their path (without protocol/query/trailing slash) is identical. */
function linkedinKey(url: string | null | undefined): string | null {
  const value = normalize(url);
  if (!value.includes("linkedin.com")) return null;
  const path = value.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[?#]/)[0] || "";
  return path.length > "linkedin.com/".length ? path.replace(/\/+$/, "") : null;
}

export function emailKey(email: string | null | undefined): string | null {
  const value = normalize(email);
  return value.includes("@") ? value : null;
}

export interface TeamLeadIndex {
  emails: Map<string, { ownerName: string | null; campaignName: string }>;
  linkedins: Map<string, { ownerName: string | null; campaignName: string }>;
  nameKeys: Map<string, { ownerName: string | null; campaignName: string }>;
}

export interface DuplicateHit {
  name: string;
  ownerName: string | null;
  campaignName: string;
}

/** Load every lead in the team (all campaigns, all owners) into match maps. */
export async function loadTeamLeadIndex(accountId: string): Promise<TeamLeadIndex> {
  const leads = await db.prospect.findMany({
    where: { campaign: { accountId } },
    select: {
      name: true,
      company: true,
      email: true,
      linkedinUrl: true,
      owner: { select: { name: true, email: true } },
      campaign: { select: { name: true } },
    },
  });
  const index: TeamLeadIndex = { emails: new Map(), linkedins: new Map(), nameKeys: new Map() };
  const ownerName = (lead: (typeof leads)[number]) => lead.owner?.name || lead.owner?.email || null;
  for (const lead of leads) {
    const hit = { ownerName: ownerName(lead), campaignName: lead.campaign.name };
    const email = emailKey(lead.email);
    if (email && !index.emails.has(email)) index.emails.set(email, hit);
    const linkedin = linkedinKey(lead.linkedinUrl);
    if (linkedin && !index.linkedins.has(linkedin)) index.linkedins.set(linkedin, hit);
    if (lead.name) {
      const key = nameCompanyKey(lead.name, lead.company);
      if (!index.nameKeys.has(key)) index.nameKeys.set(key, hit);
    }
  }
  return index;
}

export interface DuplicateCheckRow {
  name?: string | null;
  company?: string | null;
  email?: string | null;
  linkedinUrl?: string | null;
}

/**
 * Match incoming rows against the team pool. Matches within `index` are
 * reported; keys added via `seen` catch duplicates inside the same batch.
 */
export function findTeamDuplicates(
  index: TeamLeadIndex,
  rows: DuplicateCheckRow[],
  seen?: { emails: Set<string>; linkedins: Set<string>; nameKeys: Set<string> }
): DuplicateHit[] {
  const local = seen ?? { emails: new Set<string>(), linkedins: new Set<string>(), nameKeys: new Set<string>() };
  const hits: DuplicateHit[] = [];
  for (const row of rows) {
    const email = emailKey(row.email);
    const linkedin = linkedinKey(row.linkedinUrl);
    const nameKey = row.name ? nameCompanyKey(row.name, row.company) : null;
    const match =
      (email && (index.emails.get(email) || (local.emails.has(email) ? { ownerName: null, campaignName: "this batch" } : undefined))) ||
      (linkedin && (index.linkedins.get(linkedin) || (local.linkedins.has(linkedin) ? { ownerName: null, campaignName: "this batch" } : undefined))) ||
      (nameKey && (index.nameKeys.get(nameKey) || (local.nameKeys.has(nameKey) ? { ownerName: null, campaignName: "this batch" } : undefined)));
    if (match) {
      hits.push({ name: (row.name || email || linkedin || "Unknown lead").slice(0, 120), ownerName: match.ownerName, campaignName: match.campaignName });
      continue;
    }
    if (email) local.emails.add(email);
    if (linkedin) local.linkedins.add(linkedin);
    if (nameKey) local.nameKeys.add(nameKey);
  }
  return hits;
}

/** Human line for toasts, e.g. "3 leads skipped — already in the team pool, owned by Rahul". */
export function describeTeamDuplicates(hits: DuplicateHit[]): string {
  if (!hits.length) return "";
  const owners = [...new Set(hits.map((h) => h.ownerName || "another rep"))];
  const ownerPart = owners.length === 1 ? `owned by ${owners[0]}` : `owned by ${owners.slice(0, 3).join(", ")}${owners.length > 3 ? "…" : ""}`;
  return `${hits.length} lead${hits.length === 1 ? "" : "s"} skipped — already in the team pool, ${ownerPart}`;
}

/* ------------------------------------------------------------------ */
/* Call locks                                                          */
/* ------------------------------------------------------------------ */

export const LOCK_MINUTES = 30;

export function lockActive(lockedAt: Date | null | undefined): boolean {
  if (!lockedAt) return false;
  return Date.now() - lockedAt.getTime() < LOCK_MINUTES * 60 * 1000;
}

export interface LockState {
  locked: boolean;
  mine: boolean;
  lockedById: string | null;
  lockedByName: string | null;
  lockedAt: string | null;
}

export async function lockStateFor(
  prospectId: string,
  viewerId: string
): Promise<LockState & { prospectFound: boolean }> {
  const prospect = await db.prospect.findUnique({
    where: { id: prospectId },
    select: { id: true, lockedById: true, lockedAt: true, lockOwner: { select: { name: true, email: true } } },
  });
  if (!prospect) return { prospectFound: false, locked: false, mine: false, lockedById: null, lockedByName: null, lockedAt: null };
  const active = lockActive(prospect.lockedAt) && Boolean(prospect.lockedById);
  return {
    prospectFound: true,
    locked: active,
    mine: active && prospect.lockedById === viewerId,
    lockedById: active ? prospect.lockedById : null,
    lockedByName: active ? prospect.lockOwner?.name || prospect.lockOwner?.email || "another rep" : null,
    lockedAt: active && prospect.lockedAt ? prospect.lockedAt.toISOString() : null,
  };
}

/** Try to acquire (or refresh) the call lock. Fails with the current holder when someone else holds it. */
export async function acquireProspectLock(prospectId: string, userId: string, userName: string | null): Promise<
  { ok: true; state: LockState } | { ok: false; holderName: string; holderAt: string | null }
> {
  const state = await lockStateFor(prospectId, userId);
  if (!state.prospectFound) return { ok: false, holderName: "", holderAt: null };
  if (state.locked && !state.mine) return { ok: false, holderName: state.lockedByName || "another rep", holderAt: state.lockedAt };
  const updated = await db.prospect.update({
    where: { id: prospectId },
    data: { lockedById: userId, lockedAt: new Date() },
    select: { lockedAt: true },
  });
  return {
    ok: true,
    state: {
      locked: true,
      mine: true,
      lockedById: userId,
      lockedByName: userName || "you",
      lockedAt: updated.lockedAt?.toISOString() || null,
    },
  };
}

/** Release the lock — allowed for its holder or any account admin (enforced by the caller). */
export async function releaseProspectLock(prospectId: string, userId: string): Promise<boolean> {
  const result = await db.prospect.updateMany({
    where: { id: prospectId, lockedById: userId },
    data: { lockedById: null, lockedAt: null },
  });
  return result.count > 0;
}
