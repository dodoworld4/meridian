import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie } from "@/lib/auth";
import { sameOrigin } from "@/lib/rate-limit";
import { passwordSchema, parseBody } from "@/lib/validation";
import { allowResetAttempt, getResetEmailConfig, redeemPasswordReset, resetClientIp } from "@/lib/password-reset";

const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "This reset link is invalid or expired."),
  password: passwordSchema,
});

export async function POST(req: NextRequest) {
  const blocked = sameOrigin(req);
  if (blocked) return blocked;
  if (!getResetEmailConfig()) {
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
  const parsed = await parseBody(req, schema);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { token, password } = parsed.data;
  try {
    if (!await allowResetAttempt("redeem-ip", resetClientIp(req), 20)) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
    if (!await redeemPasswordReset(token, password)) {
      return NextResponse.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 });
    }
    return clearSessionCookie(NextResponse.json({ ok: true }));
  } catch {
    console.error("Password reset could not be completed.");
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
}
