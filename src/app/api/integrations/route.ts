import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized, publicUser } from "@/lib/auth";
import { integrationKeysSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";
import { encryptSecret, decryptSecret } from "@/lib/crypto";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();
  return NextResponse.json({
    integrations: {
      apollo: { connected: Boolean(user.apolloKey), keyMasked: maskKey(decryptSecret(user.apolloKey)) },
      lusha: { connected: Boolean(user.lushaKey), keyMasked: maskKey(decryptSecret(user.lushaKey)) },
    },
    user: publicUser(user),
  });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "integrations-save", max: 20, windowMs: 60 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, integrationKeysSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { apolloKey, lushaKey } = parsed.data;

  try {
    const data: { apolloKey?: string | null; lushaKey?: string | null } = {};
    if (apolloKey !== undefined) data.apolloKey = apolloKey ? encryptSecret(apolloKey) : null;
    if (lushaKey !== undefined) data.lushaKey = lushaKey ? encryptSecret(lushaKey) : null;
    const updated = await db.user.update({ where: { id: user.id }, data });

    const changed: string[] = [];
    if (apolloKey !== undefined) changed.push(apolloKey ? "apollo connected" : "apollo disconnected");
    if (lushaKey !== undefined) changed.push(lushaKey ? "lusha connected" : "lusha disconnected");
    await logAudit(user.id, AUDIT.KEYS_SAVED, changed.join(", "), req);

    return NextResponse.json({
      integrations: {
        apollo: { connected: Boolean(updated.apolloKey), keyMasked: maskKey(decryptSecret(updated.apolloKey)) },
        lusha: { connected: Boolean(updated.lushaKey), keyMasked: maskKey(decryptSecret(updated.lushaKey)) },
      },
      user: publicUser(updated),
    });
  } catch (err) {
    console.error("integrations put error", err);
    return NextResponse.json({ error: "Could not save integration keys." }, { status: 500 });
  }
}

function maskKey(key: string | null): string | null {
  if (!key) return null;
  if (key.length <= 8) return "•".repeat(key.length);
  return key.slice(0, 4) + "•".repeat(Math.max(key.length - 8, 4)) + key.slice(-4);
}
