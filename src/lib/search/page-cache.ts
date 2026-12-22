import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { DAY } from "@/lib/reliability";
import { canonicalUrlKey } from "../research/urls";

// Page entries are shared across queries and leads. Query results are cached
// separately so a stale page never extends the life of a newer search result.
export async function cachedPage<T>(url: URL, format: string, load: () => Promise<T>,
  usable: (data: T) => boolean): Promise<{ data: T; older: boolean }> {
  const key = createHash("sha256").update("page:" + format + ":" + canonicalUrlKey(url)).digest("hex");
  let previous: T | undefined;
  try {
    const row = await db.webSearchCache.findUnique({ where: { key } });
    if (row && row.expiresAt.getTime() > Date.now() - 30 * DAY) {
      previous = JSON.parse(row.resultJson);
      if (previous && usable(previous) && row.expiresAt > new Date()) return { data: previous, older: false };
    }
  } catch { console.warn("research.page_cache_read_failed"); }
  try {
    const data = await load();
    if (usable(data)) {
      const row = { resultJson: JSON.stringify(data), expiresAt: new Date(Date.now() + DAY) };
      await db.webSearchCache.upsert({ where: { key }, create: { key, ...row }, update: row })
        .catch(() => console.warn("research.page_cache_write_failed"));
    } else if (previous && usable(previous)) return { data: previous, older: true };
    return { data, older: false };
  } catch (error) {
    if (previous && usable(previous)) return { data: previous, older: true };
    throw error;
  }
}
