import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import type { DeveloperSetting } from "@prisma/client";

export const runtime = "nodejs";

const MAX_DELIVERIES = 10;

interface DeliveryLog {
  at: string;
  ok: boolean;
  event: string;
  message: string;
}

/** Parse the stored deliveries JSON defensively — never trust serialized shapes. */
function parseDeliveries(json: string | null | undefined): DeliveryLog[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is DeliveryLog => {
        if (typeof item !== "object" || item === null) return false;
        const d = item as Record<string, unknown>;
        return typeof d.at === "string" && typeof d.ok === "boolean" && typeof d.event === "string" && typeof d.message === "string";
      })
      .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
      .slice(0, MAX_DELIVERIES);
  } catch {
    return [];
  }
}

function maskedSecret(secret: string | null | undefined): string | null {
  if (!secret) return null;
  return `whsec_${secret.slice(0, 4)}…${secret.slice(-3)}`;
}

function toDto(row: DeveloperSetting) {
  return {
    apiKeyPrefix: row.apiKeyPrefix,
    keyCreatedAt: row.keyCreatedAt ? row.keyCreatedAt.toISOString() : null,
    webhookUrl: row.webhookUrl,
    webhookSecretMasked: maskedSecret(row.webhookSecret),
    lastTestAt: row.lastTestAt ? row.lastTestAt.toISOString() : null,
    lastTestStatus: row.lastTestStatus,
    deliveries: parseDeliveries(row.deliveriesJson),
  };
}

async function getOrCreateSetting(userId: string): Promise<DeveloperSetting> {
  return db.developerSetting.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

/* GET — developer settings for the signed-in user (row auto-created on first visit) */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "developer", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const row = await getOrCreateSetting(user.id);
  return NextResponse.json(toDto(row));
}

/* PUT — rotate_key | save_webhook */
export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "developer", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: { action?: string; webhookUrl?: string };
  try {
    body = (await req.json()) as { action?: string; webhookUrl?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    if (body.action === "rotate_key") {
      /* Full key exists only in this single response — we persist the sha256 hash. */
      const key = `mrk_live_${randomBytes(24).toString("hex")}`;
      const keyHash = createHash("sha256").update(key).digest("hex");
      const now = new Date();
      const row = await db.developerSetting.upsert({
        where: { userId: user.id },
        update: {
          apiKeyPrefix: key.slice(0, 16),
          apiKeyHash: keyHash,
          keyCreatedAt: now,
        },
        create: {
          userId: user.id,
          apiKeyPrefix: key.slice(0, 16),
          apiKeyHash: keyHash,
          keyCreatedAt: now,
        },
      });

      /* Provision a webhook signing secret alongside the first key if none exists. */
      const withSecret =
        row.webhookSecret === null
          ? await db.developerSetting.update({
              where: { id: row.id },
              data: { webhookSecret: `whsec_${randomBytes(12).toString("hex")}` },
            })
          : row;

      await logAudit(user.id, "developer.key_rotated", `rotated API key ${key.slice(0, 16)}`, req);
      return NextResponse.json({ key, developer: toDto(withSecret) });
    }

    if (body.action === "save_webhook") {
      const webhookUrl = (body.webhookUrl || "").trim();
      let parsedUrl: URL;
      try {
        if (!webhookUrl.startsWith("https://")) throw new Error("not https");
        parsedUrl = new URL(webhookUrl);
        if (!parsedUrl.host || !parsedUrl.hostname.includes(".")) throw new Error("bad host");
      } catch {
        return NextResponse.json({ error: "Webhook URL must be a valid https:// endpoint." }, { status: 400 });
      }

      const existing = await getOrCreateSetting(user.id);
      const row = await db.developerSetting.update({
        where: { id: existing.id },
        data: {
          webhookUrl: parsedUrl.toString(),
          ...(existing.webhookSecret === null ? { webhookSecret: `whsec_${randomBytes(12).toString("hex")}` } : {}),
        },
      });

      await logAudit(user.id, "developer.webhook_saved", `saved webhook ${parsedUrl.host}`, req);
      return NextResponse.json({ developer: toDto(row) });
    }

    return NextResponse.json({ error: "Unknown action — expected rotate_key or save_webhook." }, { status: 400 });
  } catch (err) {
    console.error("developer put error", err);
    return NextResponse.json({ error: "Could not update developer settings right now." }, { status: 500 });
  }
}

/* POST — simulate a signed webhook delivery (no external fetch in the sandbox) */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "developer", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  try {
    const row = await getOrCreateSetting(user.id);
    if (!row.webhookUrl) {
      return NextResponse.json({ error: "Save a webhook URL first." }, { status: 400 });
    }

    const now = new Date();
    const entry: DeliveryLog = {
      at: now.toISOString(),
      ok: true,
      event: "test",
      message: `Test event delivered to ${row.webhookUrl}`,
    };
    const deliveries = [entry, ...parseDeliveries(row.deliveriesJson)].slice(0, MAX_DELIVERIES);

    const updated = await db.developerSetting.update({
      where: { id: row.id },
      data: {
        lastTestAt: now,
        lastTestStatus: "delivered (simulated)",
        deliveriesJson: JSON.stringify(deliveries),
      },
    });

    await logAudit(user.id, "developer.webhook_tested", `test event -> ${row.webhookUrl}`, req);
    return NextResponse.json({ developer: toDto(updated) });
  } catch (err) {
    console.error("developer test error", err);
    return NextResponse.json({ error: "Could not run the webhook test right now." }, { status: 500 });
  }
}
