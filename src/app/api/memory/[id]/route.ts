import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/* Load a memory entry scoped to the session user; mismatch → 404 (no existence leak). */
async function getOwnedEntry(userId: string, id: string) {
  const entry = await db.memoryEntry.findUnique({ where: { id } });
  if (!entry || entry.kind === "seller_profile" || entry.userId !== userId) return null;
  return entry;
}

/* PATCH — toggle archived and/or count one usage (timesUsed + 1) */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "memory", max: 60, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const entry = await getOwnedEntry(user.id, id);
  if (!entry) {
    return NextResponse.json({ error: "Learning not found." }, { status: 404 });
  }

  let payload: Record<string, unknown>;
  try {
    const raw: unknown = await req.json();
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    payload = raw as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { archived, used } = payload;
  if (archived !== undefined && typeof archived !== "boolean") {
    return NextResponse.json({ error: "Field \"archived\" must be a boolean." }, { status: 400 });
  }
  if (used !== undefined && typeof used !== "boolean") {
    return NextResponse.json({ error: "Field \"used\" must be a boolean." }, { status: 400 });
  }
  if (archived === undefined && used === undefined) {
    return NextResponse.json({ error: "Nothing to update — provide \"archived\" or \"used\"." }, { status: 400 });
  }

  try {
    const updated = await db.memoryEntry.update({
      where: { id: entry.id },
      data: {
        ...(archived !== undefined ? { archived } : {}),
        ...(used === true ? { timesUsed: { increment: 1 } } : {}),
      },
    });
    if (archived !== undefined) {
      await logAudit(
        user.id,
        "memory.archived",
        archived ? `archived "${entry.title.slice(0, 80)}"` : `restored "${entry.title.slice(0, 80)}"`,
        req
      );
    }
    if (used === true) {
      await logAudit(user.id, "memory.updated", `used "${entry.title.slice(0, 80)}"`, req);
    }
    return NextResponse.json({ entry: updated });
  } catch (err) {
    console.error("memory patch error", err);
    return NextResponse.json({ error: "Memory update failed." }, { status: 500 });
  }
}

/* DELETE — remove the learning entirely */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "memory", max: 60, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const entry = await getOwnedEntry(user.id, id);
  if (!entry) {
    return NextResponse.json({ error: "Learning not found." }, { status: 404 });
  }

  try {
    await db.memoryEntry.delete({ where: { id: entry.id } });
    await logAudit(user.id, "memory.deleted", `deleted "${entry.title.slice(0, 80)}"`, req);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("memory delete error", err);
    return NextResponse.json({ error: "Memory delete failed." }, { status: 500 });
  }
}
