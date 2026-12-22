import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { CLIENT_FUNNEL_EVENTS, track, type FunnelEventName } from "@/lib/events";

export const runtime = "nodejs";

const value = z.union([z.string().max(120), z.number().finite(), z.boolean(), z.null()]);
const input = z.object({
  name: z.enum(CLIENT_FUNNEL_EVENTS as [FunnelEventName, ...FunnelEventName[]]),
  meta: z.record(z.string().max(40), value).optional(),
});

/** POST /api/events — records browser-emitted funnel events. */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  const limited = guard(req, { name: "funnel-event", max: 120, windowMs: 60_000, scope: user ? "user" : "ip", userId: user?.id });
  if (limited) return limited;

  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown event." }, { status: 400 });
  const { name, meta } = parsed.data;

  // Workspace events describe a signed-in user's actions only.
  if (!user && name !== "upgrade_clicked") return NextResponse.json({ error: "Sign in to record this event." }, { status: 401 });

  const entries = Object.entries(meta ?? {}).slice(0, 10);
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, entry] of entries) clean[key] = typeof entry === "string" ? entry.slice(0, 120) : entry;

  await track(name, {
    userId: user?.id ?? null,
    accountId: user?.account?.id ?? null,
    plan: typeof clean.plan === "string" ? clean.plan : null,
    meta: clean,
  });
  return NextResponse.json({ ok: true });
}
