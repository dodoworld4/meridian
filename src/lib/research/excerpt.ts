/* Search snippets arrive as raw markdown (headings, bold, links, newlines).
   Turn them into a short plain-text quote that reads cleanly in a preview. */
export function plainSnippet(raw: string) {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, "")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*?)[*_](?=\s|[.,;:!?]|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

export function presentExcerpt(raw: string, maxLength = 220) {
  const text = plainSnippet(raw);
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  const head = lastSpace >= maxLength * 0.6 ? cut.slice(0, lastSpace) : cut;
  return head.replace(/[\s,;:–—-]+$/, "") + "…";
}
