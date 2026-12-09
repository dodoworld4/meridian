import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, setSessionCookie, publicUser } from "@/lib/auth";
import { signupSchema, parseBody } from "@/lib/validation";
import { guard } from "@/lib/rate-limit";
import { logAudit, AUDIT } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // 5 signups per hour per IP
  const limited = guard(req, { name: "signup", max: 5, windowMs: 60 * 60 * 1000 });
  if (limited) return limited;

  const parsed = await parseBody(req, signupSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { email, password, name, company } = parsed.data;

  try {
    const user = await db.user.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        name: name?.trim() || null,
        company: company?.trim() || null,
        /* Every new account lands on the Free plan — upgrades go through checkout. */
        plan: "free",
        lastLoginAt: new Date(),
      },
    });
    await logAudit(user.id, AUDIT.SIGNUP, `account: ${email}`, req);
    const res = NextResponse.json({ user: publicUser(user) });
    return setSessionCookie(res, user.id, user.tokenVersion);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002" &&
        Array.isArray(err.meta?.target) && err.meta.target.includes("email")) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    console.error("signup error", err);
    return NextResponse.json({ error: "Sign up failed. Please try again." }, { status: 500 });
  }
}
