import { NextRequest, NextResponse } from "next/server";
import type { Deliverability } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const DOMAIN_RE = /^(\w[-\w]*\.)+[a-z]{2,}$/;
const DOMAIN_ERROR = "Enter a valid domain (e.g. mail.yourcompany.com)";

/* ---------------- record + DTO helpers ---------------- */

interface DnsRecord {
  type: string;
  host: string;
  value: string;
}

function buildRecords(domain: string | null): DnsRecord[] {
  if (!domain) return [];
  return [
    { type: "TXT", host: domain, value: "v=spf1 include:spf.meridian.dev ~all" },
    { type: "CNAME", host: "mte1._domainkey", value: "mte1.dkim.meridian.dev" },
    { type: "TXT", host: "_dmarc", value: "v=DMARC1; p=none; rua=mailto:dmarc@meridian.dev" },
  ];
}

function parseCheckJson(checkJson: string | null): { records?: unknown; lastCheck?: string } {
  if (!checkJson) return {};
  try {
    const parsed: unknown = JSON.parse(checkJson);
    if (parsed && typeof parsed === "object") return parsed as { records?: unknown; lastCheck?: string };
    return {};
  } catch {
    return {};
  }
}

function getOrCreateRow(userId: string) {
  return db.deliverability.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

function toDto(row: Deliverability) {
  const check = parseCheckJson(row.checkJson);
  return {
    domain: row.domain,
    spfVerified: row.spfVerified,
    dkimVerified: row.dkimVerified,
    dmarcVerified: row.dmarcVerified,
    warmupStartedAt: row.warmupStartedAt ? row.warmupStartedAt.toISOString() : null,
    records: buildRecords(row.domain),
    lastCheck: typeof check.lastCheck === "string" ? check.lastCheck : null,
  };
}

function invalidBody() {
  return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
}

/* GET — current deliverability state (+ generated DNS records when a domain is set) */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  try {
    const row = await getOrCreateRow(user.id);
    return NextResponse.json(toDto(row));
  } catch (err) {
    console.error("deliverability get error", err);
    return NextResponse.json({ error: "Could not load deliverability state." }, { status: 500 });
  }
}

/* PUT — set the sending domain (resets all verifications, regenerates expected records) */
export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "deliverability", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidBody();
  }
  const parsed = body as { domain?: unknown };
  const raw = typeof parsed.domain === "string" ? parsed.domain.trim().toLowerCase() : "";
  const domain = raw.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!domain || !DOMAIN_RE.test(domain)) {
    return NextResponse.json({ error: DOMAIN_ERROR }, { status: 400 });
  }

  try {
    const row = await getOrCreateRow(user.id);
    const now = new Date();
    const updated = await db.deliverability.update({
      where: { id: row.id },
      data: {
        domain,
        spfVerified: false,
        dkimVerified: false,
        dmarcVerified: false,
        checkJson: JSON.stringify({ records: buildRecords(domain), lastCheck: now.toISOString() }),
      },
    });
    await logAudit(user.id, "deliverability.domain", `sending domain set to ${domain}`, req);
    return NextResponse.json({ deliverability: toDto(updated) });
  } catch (err) {
    console.error("deliverability put error", err);
    return NextResponse.json({ error: "Could not save the sending domain." }, { status: 500 });
  }
}

/* POST — { check: "spf"|"dkim"|"dmarc" } simulated DNS verification, or { action: "warmup" } */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "deliverability", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidBody();
  }
  const parsed = body as { check?: unknown; action?: unknown };

  try {
    const row = await getOrCreateRow(user.id);

    /* IP warmup — idempotent: the first start timestamp sticks. */
    if (parsed.action === "warmup") {
      if (row.warmupStartedAt) {
        return NextResponse.json({ deliverability: toDto(row) });
      }
      const updated = await db.deliverability.update({
        where: { id: row.id },
        data: { warmupStartedAt: new Date() },
      });
      await logAudit(user.id, "deliverability.warmup", "IP warmup started — 14-day sending-volume ramp", req);
      return NextResponse.json({ deliverability: toDto(updated) });
    }

    /* Simulated DNS record verification. */
    if (parsed.check !== undefined) {
      const check = parsed.check;
      if (check !== "spf" && check !== "dkim" && check !== "dmarc") {
        return NextResponse.json({ error: "Unknown check — use spf, dkim or dmarc." }, { status: 400 });
      }
      if (!row.domain) {
        return NextResponse.json({ error: "Add a sending domain first." }, { status: 400 });
      }
      const now = new Date();
      const flag = check === "spf" ? { spfVerified: true } : check === "dkim" ? { dkimVerified: true } : { dmarcVerified: true };
      const updated = await db.deliverability.update({
        where: { id: row.id },
        data: {
          ...flag,
          checkJson: JSON.stringify({ records: buildRecords(row.domain), lastCheck: now.toISOString() }),
        },
      });
      await logAudit(user.id, "deliverability.verified", `${check.toUpperCase()} record verified for ${row.domain} (simulated DNS lookup)`, req);
      return NextResponse.json({ deliverability: toDto(updated) });
    }

    return NextResponse.json({ error: "Nothing to do — provide a check type (spf/dkim/dmarc) or action." }, { status: 400 });
  } catch (err) {
    console.error("deliverability post error", err);
    return NextResponse.json({ error: "Deliverability action failed. Please try again." }, { status: 500 });
  }
}
