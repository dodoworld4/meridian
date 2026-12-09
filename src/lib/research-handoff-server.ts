import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { PreviewResult } from "@/lib/research-handoff";

type Snapshot = { id: string; brief: string; result: PreviewResult; expiresAt: number };

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update("meridian:research-handoff:v1:").update(payload).digest();
}

export function issueResearchHandoff(brief: string, result: PreviewResult, secret: string) {
  const expiresAt = Date.now() + 60 * 60 * 1000;
  const snapshot: Snapshot = { id: randomUUID(), brief, result, expiresAt };
  const payload = Buffer.from(JSON.stringify(snapshot)).toString("base64url");
  return { ...result, token: payload + "." + signature(payload, secret).toString("base64url"), expiresAt };
}

export function verifyResearchHandoff(token: string, secret: string): Snapshot | null {
  const [payload, digest, extra] = token.split(".");
  if (!payload || !digest || extra !== undefined) return null;
  const supplied = Buffer.from(digest, "base64url");
  const expected = signature(payload, secret);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const snapshot = JSON.parse(Buffer.from(payload, "base64url").toString()) as Snapshot;
    return snapshot.expiresAt > Date.now() ? snapshot : null;
  } catch {
    return null;
  }
}
