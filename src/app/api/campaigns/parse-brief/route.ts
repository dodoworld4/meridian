import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, unauthorized } from "@/lib/auth";
import { parseBriefToFilters } from "@/lib/ai";
import { guard } from "@/lib/rate-limit";
import { parseBody } from "@/lib/validation";
import { z } from "zod";

export const runtime = "nodejs";
// Vercel serverless cap (all non-enterprise plans): 60s. AI helpers fail soft.
export const maxDuration = 60;

const briefParseSchema = z.object({
  text: z
    .string()
    .trim()
    .min(10, "Write at least a few words about what you sell — plain language is fine.")
    .max(8000, "Description is too long (max 8000 characters)."),
});

/**
 * POST /api/campaigns/parse-brief
 * Interprets a casual, free-form description of the user's business and returns
 * structured targeting filters (industries, seniorities, personas, geographies),
 * a suggested campaign name and a short "here is what I understood" summary.
 * Used by the campaign wizard so users never have to write a formal brief.
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return unauthorized();

  // Cheap AI call, but it is still an LLM round-trip — 30 per user per 10 minutes.
  const limited = guard(req, { name: "brief-parse", max: 30, windowMs: 10 * 60 * 1000, userId: user.id, scope: "user" });
  if (limited) return limited;

  const parsed = await parseBody(req, briefParseSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const result = await parseBriefToFilters(parsed.data.text);
    if (!result) {
      return NextResponse.json(
        { error: "The AI could not interpret that yet. Add one more sentence about what you sell and who buys it." },
        { status: 502 }
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("brief parse error", err);
    return NextResponse.json({ error: "Could not read your description. Please try again." }, { status: 500 });
  }
}
