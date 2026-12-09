import { createHash, createHmac, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/rate-limit";

const RESET_WINDOW_MS = 30 * 60 * 1000;

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function getResetEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PASSWORD_RESET_FROM?.trim();
  const configuredOrigin = process.env.PASSWORD_RESET_ORIGIN?.trim();
  if (!apiKey || !from || !configuredOrigin) return null;

  try {
    const url = new URL(configuredOrigin);
    if (url.protocol !== "https:" || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
    return { apiKey, from, origin: url.origin };
  } catch {
    return null;
  }
}

export function resetClientIp(req: NextRequest) {
  const forwarded = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  return process.env.VERCEL === "1" ? forwarded || "unknown" : clientIp(req);
}

export async function allowResetAttempt(scope: string, identity: string, max: number) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return false;
  const now = new Date();
  const key = createHmac("sha256", secret).update(scope + ":" + identity).digest("hex");
  const expiresAt = new Date(now.getTime() + RESET_WINDOW_MS);
  const [result] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "PasswordResetLimit" ("key", "count", "expiresAt")
    VALUES (${key}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "PasswordResetLimit"."expiresAt" <= ${now} THEN 1
                     ELSE "PasswordResetLimit"."count" + 1 END,
      "expiresAt" = CASE WHEN "PasswordResetLimit"."expiresAt" <= ${now} THEN ${expiresAt}
                         ELSE "PasswordResetLimit"."expiresAt" END
    WHERE "PasswordResetLimit"."expiresAt" <= ${now} OR "PasswordResetLimit"."count" < ${max}
    RETURNING "count"
  `;
  return result !== undefined;
}

export async function sendPasswordReset(email: string, config: NonNullable<ReturnType<typeof getResetEmailConfig>>) {
  const now = new Date();
  await db.$transaction([
    db.passwordResetLimit.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.passwordResetToken.deleteMany({ where: { expiresAt: { lte: now } } }),
  ]);

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, tokenVersion: true, isDemo: true, passwordHash: true },
  });
  if (!user || user.isDemo || user.passwordHash.startsWith("google:")) return;

  const token = randomBytes(32).toString("base64url");
  const tokenDigest = digest(token);
  await db.passwordResetToken.create({
    data: {
      digest: tokenDigest,
      userId: user.id,
      tokenVersion: user.tokenVersion,
      expiresAt: new Date(Date.now() + RESET_WINDOW_MS),
    },
  });

  // A URL fragment keeps the token out of request logs and referrer headers.
  const link = new URL("/reset-password", config.origin);
  link.hash = token;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + config.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: config.from,
        to: [user.email],
        subject: "Reset your Meridian password",
        text: "Open this link to reset your Meridian password:\n\n" + link.href +
          "\n\nThis link expires in 30 minutes. If you did not request it, you can ignore this email.",
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Reset email provider rejected the request.");
  } catch (error) {
    await db.passwordResetToken.deleteMany({ where: { digest: tokenDigest } });
    throw error;
  }
}

export async function redeemPasswordReset(token: string, password: string) {
  const tokenDigest = digest(token);
  const reset = await db.passwordResetToken.findUnique({ where: { digest: tokenDigest } });
  if (!reset || reset.expiresAt <= new Date()) return false;
  const passwordHash = hashPassword(password);
  return db.$transaction(async (tx) => {
    // Update the user first so all redemptions for the account share the same lock order.
    const update = await tx.user.updateMany({
      where: {
        id: reset.userId,
        tokenVersion: reset.tokenVersion,
        isDemo: false,
        passwordResetTokens: { some: { digest: tokenDigest, expiresAt: { gt: new Date() } } },
      },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    });
    if (update.count !== 1) return false;
    await tx.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
    return true;
  });
}
