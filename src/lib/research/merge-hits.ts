import type { SearchHit } from "./web-search";

/** Give each query a place in the model's limited evidence window. */
export function mergeHits(batches: PromiseSettledResult<SearchHit[]>[]) {
  const groups = batches.flatMap(batch => batch.status === "fulfilled" ? [batch.value] : []);
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  const depth = Math.max(0, ...groups.map(group => group.length));
  for (let index = 0; index < depth; index++) {
    for (const group of groups) {
      const hit = group[index];
      if (hit?.url && !seen.has(hit.url)) {
        hits.push(hit);
        seen.add(hit.url);
      }
    }
  }
  return hits;
}
