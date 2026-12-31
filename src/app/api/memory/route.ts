import { NextRequest, NextResponse } from "next/server";
import type { MemoryEntry } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { guard } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

const KINDS = ["objection", "opener", "pattern", "insight"] as const;
type MemoryKind = (typeof KINDS)[number];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Collapse whitespace and cut cleanly at a word boundary, ~max chars. */
function cleanTruncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const slice = t.slice(0, max + 1);
  const cut = slice.lastIndexOf(" ");
  const base = (cut > Math.floor(max * 0.6) ? slice.slice(0, cut) : t.slice(0, max)).replace(/[\s,;:.]+$/, "");
  return `${base}\u2026`;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

/** Specific, opinionated handling guidance — rotated per objection. */
const OBJECTION_GUIDANCE: string[] = [
  "Handle by offering the bounded pilot and the overlap math; never ask them to rip out the incumbent.",
  "Concede the point, then send the two-week parallel-run plan: the pilot works on their live pipeline while the incumbent stays in place.",
  "Answer with cost-per-meeting, not cost-per-seat — show the fully loaded SDR hours this replaces before any pricing talk.",
  "Ask what their current sourcing costs per booked meeting, then benchmark it against last quarter's campaign math on the call.",
  "Respond with proof, not promises: a raw, unedited research brief on one of their own accounts, sent within the hour.",
];

/* Reply intent → confidence in the messaging angle that earned the reply. */
const REPLY_CONFIDENCE: Record<string, number> = {
  high_intent: 90,
  meeting_request: 90,
  pricing: 75,
  not_now: 60,
  referral: 65,
};

interface NewEntryInput {
  kind: MemoryKind;
  title: string;
  body: string;
  source: string;
  confidence: number;
  campaignId: string | null;
}

/* ------------------------------------------------------------------ */
/* GET — Sales Memory inbox: entries newest first + kind counts        */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "memory", max: 60, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const entries = await db.memoryEntry.findMany({
    where: { userId: user.id, kind: { not: "seller_profile" } },
    orderBy: [{ createdAt: "desc" }],
    take: 400,
  });

  /* Counters reflect the active library; archived entries are tracked separately. */
  const live = entries.filter((e) => !e.archived);
  const counts = {
    total: live.length,
    objection: live.filter((e) => e.kind === "objection").length,
    opener: live.filter((e) => e.kind === "opener").length,
    pattern: live.filter((e) => e.kind === "pattern").length,
    insight: live.filter((e) => e.kind === "insight").length,
    archived: entries.length - live.length,
  };

  return NextResponse.json({ entries, counts });
}

/* ------------------------------------------------------------------ */
/* POST — action: "create" (manual learning) | "extract" (auto-mining) */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  const limited = guard(req, { name: "memory", max: 60, windowMs: 60_000, userId: user.id, scope: "user" });
  if (limited) return limited;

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

  if (payload.action === "create") {
    const kindRaw = typeof payload.kind === "string" ? payload.kind.trim().toLowerCase() : "";
    if (!KINDS.includes(kindRaw as MemoryKind)) {
      return NextResponse.json({ error: "Kind must be one of: objection, opener, pattern, insight." }, { status: 400 });
    }
    const title = typeof payload.title === "string" ? payload.title.trim() : "";
    if (title.length < 1 || title.length > 140) {
      return NextResponse.json({ error: "Title must be between 1 and 140 characters." }, { status: 400 });
    }
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (body.length < 1 || body.length > 1200) {
      return NextResponse.json({ error: "Body must be between 1 and 1200 characters." }, { status: 400 });
    }

    try {
      const entry = await db.memoryEntry.create({
        data: { userId: user.id, kind: kindRaw, title, body, source: "manual", confidence: 60 },
      });
      await logAudit(user.id, "memory.created", `saved learning "${title.slice(0, 80)}"`, req);
      return NextResponse.json({ entry });
    } catch (err) {
      console.error("memory create error", err);
      return NextResponse.json({ error: "Could not save the learning right now." }, { status: 500 });
    }
  }

  if (payload.action === "extract") {
    try {
      const userId = user.id;
      const existing = await db.memoryEntry.findMany({ where: { userId }, select: { title: true } });
      const seen = new Set(existing.map((e) => e.title));
      const createdRows: MemoryEntry[] = [];
      let budget = 25;

      async function push(input: NewEntryInput): Promise<void> {
        if (budget <= 0 || seen.has(input.title)) return;
        seen.add(input.title);
        const row = await db.memoryEntry.create({
          data: {
            userId,
            campaignId: input.campaignId,
            kind: input.kind,
            title: input.title,
            body: input.body,
            source: input.source,
            confidence: input.confidence,
          },
        });
        createdRows.push(row);
        budget -= 1;
      }

      /* 1) Meetings → objections + pain-point insights */
      const meetings = await db.meetingNote.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }] });
      let guidanceIdx = 0;
      for (const note of meetings) {
        let summary: { objections?: unknown; painPoints?: unknown } | null = null;
        try {
          summary = JSON.parse(note.summaryJson) as { objections?: unknown; painPoints?: unknown };
        } catch {
          summary = null;
        }
        if (!summary) continue;

        for (const objection of stringList(summary.objections)) {
          const text = objection.replace(/\s+/g, " ").trim();
          const guidance = OBJECTION_GUIDANCE[guidanceIdx % OBJECTION_GUIDANCE.length];
          guidanceIdx += 1;
          await push({
            kind: "objection",
            title: `"${cleanTruncate(text, 90)}"`,
            body: `Appears when\u2026: ${text} ${guidance}`,
            source: "meeting",
            confidence: 85,
            campaignId: note.campaignId,
          });
        }

        for (const pain of stringList(summary.painPoints)) {
          const text = pain.replace(/\s+/g, " ").trim();
          await push({
            kind: "insight",
            title: cleanTruncate(text, 90),
            body: `Pain confirmed in a live meeting: ${text} Tie the pitch to this exact pain within the first two sentences.`,
            source: "meeting",
            confidence: 80,
            campaignId: note.campaignId,
          });
        }
      }

      /* 2) Replies → openers whose messaging angle produced a response */
      const replied = await db.outreach.findMany({
        where: { userId, replyIntent: { not: null } },
        include: { prospect: { select: { name: true } } },
        orderBy: [{ updatedAt: "desc" }],
      });
      for (const row of replied) {
        const replyText = (row.replyText || "").replace(/\s+/g, " ").trim();
        if (!replyText) continue;
        const intent = (row.replyIntent || "").trim();
        const confidence = REPLY_CONFIDENCE[intent] ?? 65;
        await push({
          kind: "opener",
          title: `Winning reply from ${row.prospect.name}`,
          body: `Reply: "${cleanTruncate(replyText, 200)}" \u2014 classified ${intent.replace(/_/g, " ")}. This messaging angle produced a response; reuse the framing.`,
          source: "reply",
          confidence,
          campaignId: row.campaignId,
        });
      }

      if (createdRows.length > 0) {
        await logAudit(userId, "memory.extracted", `${createdRows.length} learnings extracted`, req);
      }
      return NextResponse.json({ created: createdRows.length, entries: createdRows });
    } catch (err) {
      console.error("memory extract error", err);
      return NextResponse.json({ error: "Memory extraction failed." }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Unknown action. Use "create" or "extract".' }, { status: 400 });
}
