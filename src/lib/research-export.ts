type ExportProspect = { briefJson: string | null; evidence?: string | null; sourceUrl?: string | null; notes?: string | null };

/** Keep export usable even when an older or incomplete brief is stored. */
export function researchExportFields(prospect: ExportProspect): string[] {
  const text = (value: unknown): string => typeof value === "string" ? value : "";
  let brief: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(prospect.briefJson || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) brief = parsed;
  } catch { /* Preserve the contact when its brief cannot be parsed. */ }
  const urls = [prospect.sourceUrl, ...(Array.isArray(brief.sources) ? brief.sources.map(s => s?.url) : [])]
    .filter((url): url is string => {
      try { const parsed = new URL(text(url)); return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password; }
      catch { return false; }
    });
  const draft = brief.emailDraft && typeof brief.emailDraft === "object" ? brief.emailDraft as Record<string, unknown> : {};
  const openers = Array.isArray(brief.callOpeners) ? brief.callOpeners.map(o => text(o?.text)).filter(Boolean).join("\n") : "";
  return [text(prospect.evidence), [...new Set(urls)].join("\n"), text(draft.subject), text(draft.body), openers, text(prospect.notes)];
}
