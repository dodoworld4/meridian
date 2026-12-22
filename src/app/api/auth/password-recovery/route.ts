import { createHash, randomBytes } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { emailSchema, passwordSchema } from "@/lib/validation";
import { durableGuard } from "@/lib/rate-limit-durable";

export const runtime = "nodejs";

const lifetime = 30 * 60 * 1000;
const digest = (secret: string, version: number) =>
  createHash("sha256").update(secret + ":" + version).digest("hex");

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request"), email: emailSchema }),
  z.object({
    action: z.literal("reset"),
    token: z.string().regex(/^[a-zA-Z0-9]{1,64}\.[a-f0-9]{64}$/),
    password: passwordSchema,
    confirmation: z.string().max(200),
  }),
]);

export async function POST(req: NextRequest) {
  const limited = await durableGuard(req, { name: "password-recovery", max: 8, windowMs: 10 * 60 * 1000 });
  if (limited) return limited;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details." }, { status: 400 });
  }
  const data = parsed.data;

  if (data.action === "request") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.PASSWORD_RESET_FROM;
    if (!apiKey || !from) {
      return NextResponse.json({ error: "Password reset email is currently unavailable. If you use Google to sign in, return to sign-in and choose Continue with Google." }, { status: 503 });
    }
    after(async () => {
      try {
        const user = await db.user.findUnique({
          where: { email: data.email },
          select: { id: true, email: true, tokenVersion: true, isDemo: true, blockedAt: true },
        });
        if (!user || user.isDemo || user.blockedAt) return;
        const secret = randomBytes(32).toString("hex");
        const hash = digest(secret, user.tokenVersion);
        const now = Date.now();
        const saved = await db.user.updateMany({
          where: {
            id: user.id, tokenVersion: user.tokenVersion,
            OR: [{ resetExpiresAt: null }, { resetExpiresAt: { lte: new Date(now + lifetime - 120_000) } }],
          },
          data: { resetTokenHash: hash, resetExpiresAt: new Date(now + lifetime) },
        });
        if (!saved.count) return;
        const link = new URL(process.env.PASSWORD_RESET_ORIGIN || req.nextUrl.origin);
        const localHost = link.hostname === "localhost" || link.hostname === "127.0.0.1";
        if (link.protocol !== "https:" && !(localHost && link.protocol === "http:")) throw new Error("Password reset origin must use HTTPS");
        link.hash = "/reset-password?token=" + user.id + "." + secret;
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            from, to: [user.email], subject: "Reset your Meridian password",
            text: "Open this link to reset your Meridian password: " + link.href +
              "\n\nThe link expires in 30 minutes. If you didn't request a reset, you can ignore this email.",
          }),
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) console.error("Password reset email rejected by provider", response.status);
      } catch {
        console.error("Password reset email could not be prepared or sent");
      }
    });
    return NextResponse.json({ message: "If this email belongs to a Meridian account, check your inbox for a reset link." });
  }

  if (data.password !== data.confirmation) {
    return NextResponse.json({ error: "Passwords must match." }, { status: 400 });
  }
  const [id, secret] = data.token.split(".");
  const user = await db.user.findUnique({
    where: { id },
    select: { tokenVersion: true, resetTokenHash: true, resetExpiresAt: true },
  });
  const hash = user && digest(secret, user.tokenVersion);
  const invalid = () => NextResponse.json({ error: "This reset link is invalid or expired. Request a new link." }, { status: 400 });
  if (!user || !hash || user.resetTokenHash !== hash || !user.resetExpiresAt || user.resetExpiresAt <= new Date()) return invalid();

  const updated = await db.user.updateMany({
    where: { id, tokenVersion: user.tokenVersion, resetTokenHash: hash, resetExpiresAt: { gt: new Date() } },
    data: {
      passwordHash: hashPassword(data.password), tokenVersion: { increment: 1 },
      resetTokenHash: null, resetExpiresAt: null,
    },
  });
  return updated.count ? NextResponse.json({ message: "Password updated. Sign in with your new password." }) : invalid();
}
