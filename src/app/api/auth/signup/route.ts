import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, setSessionCookie, publicUser } from "@/lib/auth";
import { signupSchema, parseBody } from "@/lib/validation";
import { durableGuard } from "@/lib/rate-limit-durable";
import { logAudit, AUDIT } from "@/lib/audit";
import { track } from "@/lib/events";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // 5 signups per hour per IP, shared across all instances.
  const limited = await durableGuard(req, { name: "signup", max: 5, windowMs: 60 * 60 * 1000 });
  if (limited) return limited;

  const parsed = await parseBody(req, signupSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { email, password, name, company } = parsed.data;

  try {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      // Do not confirm account existence beyond what's necessary.
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    const user = await db.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        name: name?.trim() || null,
        company: company?.trim() || null,
        /* Every new account lands on the 7-day trial — upgrades go through checkout. */
        plan: "free",
        account: { create: { plan: "trial", trialEndsAt: new Date(Date.now() + 7 * 86400000) } },
        lastLoginAt: new Date(),
      },
      include: { account: { select: { id: true, pilot: true } } },
    });
    await logAudit(user.id, AUDIT.SIGNUP, `account: ${email}`, req);
    await track("signup", { userId: user.id, accountId: user.account?.id, plan: "trial" });
    const res = NextResponse.json({ user: publicUser(user) });
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    console.error("signup error", err);
    return NextResponse.json({ error: "Sign up failed. Please try again." }, { status: 500 });
  }
}
