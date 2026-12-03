import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/* AES-256-GCM encryption for third-party API keys stored in the database.
 * Key is derived from KEY_ENCRYPTION_SECRET (falls back to SESSION_SECRET).
 * Values are prefixed "enc:v1:" so legacy plaintext rows keep working and get
 * re-encrypted the next time they are saved. */

const PREFIX = "enc:v1:";

function key(): Buffer {
  const secret = process.env.KEY_ENCRYPTION_SECRET || process.env.SESSION_SECRET || "meridian-dev-secret-change-in-prod";
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith(PREFIX)) return stored; // legacy plaintext
  try {
    const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
