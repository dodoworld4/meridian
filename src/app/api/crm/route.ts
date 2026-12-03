import { NextRequest, NextResponse } from "next/server";
import type { CrmSync } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const PROVIDERS = ["hubspot", "salesforce", "pipedrive"] as const;
type Provider = (typeof PROVIDERS)[number];

const PROVIDER_NAMES: Record<Provider, string> = {
  hubspot: "HubSpot",
  salesforce: "Salesforce",
  pipedrive: "Pipedrive",
};

const MAX_STORED_LOG = 50; // kept in logJson (append order, oldest first)
const MAX_RETURNED_LOG = 20; // returned to the client, newest first
const MAX_PUSH_BATCH = 50; // simulated per-push cap

/* ---------------- log helpers ---------------- */

interface StoredLogEntry {
  at: string;
  ok: boolean;
  message: string;
}

function parseStoredLog(logJson: string | null | undefined): StoredLogEntry[] {
  if (!logJson) return [];
  try {
    const parsed: unknown = JSON.parse(logJson);
    if (!Array.isArray(parsed)) return [];
    const entries: StoredLogEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const raw = item as Record<string, unknown>;
      entries.push({
        at: typeof raw.at === "string" ? raw.at : new Date().toISOString(),
        ok: Boolean(raw.ok),
        message: typeof raw.message === "string" ? raw.message : "",
      });
    }
    return entries;
  } catch {
    return [];
  }
}

function appendLog(logJson: string | null | undefined, ok: boolean, message: string): string {
  const entries = parseStoredLog(logJson);
  entries.push({ at: new Date().toISOString(), ok, message });
  return JSON.stringify(entries.slice(-MAX_STORED_LOG));
}

/* ---------------- row + DTO helpers ---------------- */

function getOrCreateSync(userId: string, provider: Provider) {
  return db.crmSync.upsert({
    where: { userId_provider: { userId, provider } },
    update: {},
    create: { userId, provider },
  });
}

function mapSync(row: CrmSync) {
  const log = parseStoredLog(row.logJson)
    .slice()
    .reverse()
    .slice(0, MAX_RETURNED_LOG)
    .map((entry) => ({ at: entry.at, ok: entry.ok, event: "sync", message: entry.message }));
  return {
    provider: row.provider,
    connected: row.connected,
    autoSync: row.autoSync,
    syncedCount: row.syncedCount,
    lastSyncAt: row.lastSyncAt ? row.lastSyncAt.toISOString() : null,
    log,
  };
}

function isProvider(value: unknown): value is Provider {
  return typeof value === "string" && (PROVIDERS as readonly string[]).includes(value);
}

function invalidBody() {
  return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
}

const UNKNOWN_PROVIDER_ERROR = "Unknown CRM provider. Supported: hubspot, salesforce, pipedrive.";

/* GET — all three provider rows, upsert-defaulted, ordered hubspot → salesforce → pipedrive */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  try {
    const rows = await Promise.all(PROVIDERS.map((provider) => getOrCreateSync(user.id, provider)));
    return NextResponse.json({ syncs: rows.map(mapSync) });
  } catch (err) {
    console.error("crm get error", err);
    return NextResponse.json({ error: "Could not load CRM sync state." }, { status: 500 });
  }
}

/* PUT — connect / disconnect a provider, toggle auto-sync */
export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "crm", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidBody();
  }
  const parsed = body as { provider?: unknown; connected?: unknown; autoSync?: unknown };
  if (!isProvider(parsed.provider)) {
    return NextResponse.json({ error: UNKNOWN_PROVIDER_ERROR }, { status: 400 });
  }
  const provider = parsed.provider;
  if (parsed.connected !== undefined && typeof parsed.connected !== "boolean") {
    return NextResponse.json({ error: "connected must be a boolean." }, { status: 400 });
  }
  if (parsed.autoSync !== undefined && typeof parsed.autoSync !== "boolean") {
    return NextResponse.json({ error: "autoSync must be a boolean." }, { status: 400 });
  }
  if (parsed.connected === undefined && parsed.autoSync === undefined) {
    return NextResponse.json({ error: "Nothing to update — provide connected or autoSync." }, { status: 400 });
  }

  try {
    const row = await getOrCreateSync(user.id, provider);
    const data: { connected?: boolean; autoSync?: boolean; logJson?: string } = {};
    let logJson: string | null = row.logJson;
    const audits: { action: string; detail: string }[] = [];

    if (typeof parsed.connected === "boolean" && parsed.connected !== row.connected) {
      data.connected = parsed.connected;
      if (parsed.connected) {
        logJson = appendLog(logJson, true, "Connected — OAuth flow simulated in demo, API scopes: contacts.read contacts.write");
        audits.push({
          action: "crm.connected",
          detail: `${PROVIDER_NAMES[provider]} connected (OAuth simulated, scopes: contacts.read contacts.write)`,
        });
      } else {
        logJson = appendLog(logJson, true, `Disconnected from ${PROVIDER_NAMES[provider]} — synced contacts remain in your CRM`);
        audits.push({ action: "crm.disconnect", detail: `${PROVIDER_NAMES[provider]} disconnected` });
      }
    }

    if (typeof parsed.autoSync === "boolean" && parsed.autoSync !== row.autoSync) {
      data.autoSync = parsed.autoSync;
      logJson = appendLog(
        logJson,
        true,
        parsed.autoSync ? "Auto-sync enabled — researched leads push nightly" : "Auto-sync disabled — nightly push paused"
      );
      audits.push({ action: "crm.autosync", detail: `${PROVIDER_NAMES[provider]}: auto-sync ${parsed.autoSync ? "enabled" : "disabled"}` });
    }

    if (typeof logJson === "string" && logJson !== row.logJson) data.logJson = logJson;

    const updated = await db.crmSync.update({ where: { id: row.id }, data });
    for (const audit of audits) {
      await logAudit(user.id, audit.action, audit.detail, req);
    }
    return NextResponse.json({ sync: mapSync(updated) });
  } catch (err) {
    console.error("crm put error", err);
    return NextResponse.json({ error: "Could not update CRM connection." }, { status: 500 });
  }
}

/* POST — push researched contacts into a provider (simulated field-mapped sync) */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "crm", max: 40, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidBody();
  }
  const parsed = body as { provider?: unknown; campaignId?: unknown };
  if (!isProvider(parsed.provider)) {
    return NextResponse.json({ error: UNKNOWN_PROVIDER_ERROR }, { status: 400 });
  }
  const provider = parsed.provider;
  const campaignId = typeof parsed.campaignId === "string" && parsed.campaignId.trim() !== "" ? parsed.campaignId : undefined;

  try {
    let campaignName: string | null = null;
    if (campaignId) {
      const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true, userId: true, name: true } });
      if (!campaign || campaign.userId !== user.id) {
        return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
      }
      campaignName = campaign.name;
    }

    const candidates = await db.prospect.count({
      where: {
        tier: { not: "pending" },
        campaign: { userId: user.id },
        ...(campaignId ? { campaignId } : {}),
      },
    });
    const pushed = Math.min(candidates, MAX_PUSH_BATCH);

    const row = await getOrCreateSync(user.id, provider);
    const now = new Date();
    const updated = await db.crmSync.update({
      where: { id: row.id },
      data: {
        syncedCount: { increment: pushed },
        lastSyncAt: now,
        logJson: appendLog(
          row.logJson,
          true,
          `Pushed ${pushed} researched contacts to ${PROVIDER_NAMES[provider]} (mapping: Name→Full name, Company→Company, Title→Job title, Email→Email, Meridian score→Custom property)`
        ),
      },
    });

    await logAudit(
      user.id,
      "crm.pushed",
      `${PROVIDER_NAMES[provider]}: pushed ${pushed} researched contacts${campaignName ? ` from "${campaignName.slice(0, 60)}"` : ""}`,
      req
    );
    return NextResponse.json({ sync: mapSync(updated), pushed });
  } catch (err) {
    console.error("crm push error", err);
    return NextResponse.json({ error: "CRM push failed. Please try again." }, { status: 500 });
  }
}
