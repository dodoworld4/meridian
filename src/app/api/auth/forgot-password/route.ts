import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/rate-limit";
import { emailSchema, parseBody } from "@/lib/validation";
import { allowResetAttempt, getResetEmailConfig, resetClientIp, sendPasswordReset } from "@/lib/password-reset";

const schema = z.object({ email: emailSchema });

export async function POST(req: NextRequest) {
  const blocked = sameOrigin(req);
  if (blocked) return blocked;

  const config = getResetEmailConfig();
  if (!config) {
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }

  const parsed = await parseBody(req, schema);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { email } = parsed.data;
  const ip = resetClientIp(req);
  try {
    if (!await allowResetAttempt("request-ip", ip, 12)) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
    if (await allowResetAttempt("request-email", email, 3)) {
      after(async () => {
        try {
          await sendPasswordReset(email, config);
        } catch {
          console.error("Password reset email could not be sent.");
        }
      });
    }
    return NextResponse.json({ message: "If this email can receive a password reset, a link will arrive shortly." }, { status: 202 });
  } catch {
    console.error("Password reset request could not be processed.");
    return NextResponse.json({ error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
}
