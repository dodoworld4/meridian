"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, PlugZap } from "lucide-react";

const MCP_URL = typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "https://meridian-meridian-801e.vercel.app/api/mcp";

export function ClaudeCard() {
  const [copied, setCopied] = useState(false);
  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(MCP_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <section className="glass rounded-xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line2 bg-ink/5 text-gold">
          <PlugZap className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold tracking-tight">Connect Claude</h2>
          <p className="mt-1 text-sm leading-6 text-inkmuted">Connect Claude to your Meridian workspace with the remote MCP server. Claude can research prospects, add evidence-backed leads, save briefs, manage tasks and prepare email drafts.</p>
        </div>
        <span className="rounded-full border border-goldline bg-goldsoft px-2.5 py-1 text-[11px] font-medium text-gold">MCP</span>
      </div>
      <ol className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-xs font-semibold">1</span><span className="leading-6 text-inkmuted">Generate your Meridian API key above and copy it. It is shown only once.</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-xs font-semibold">2</span><span className="leading-6 text-inkmuted">In a Claude client that supports remote MCP, add a custom connector using the server URL below.</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-xs font-semibold">3</span><span className="leading-6 text-inkmuted">Choose Bearer authentication and use your Meridian API key.</span></li>
        <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink/5 text-xs font-semibold">4</span><span className="leading-6 text-inkmuted">Test by asking Claude to call get_context, then list your campaigns.</span></li>
      </ol>
      <div className="mt-5 rounded-lg border border-line bg-black/20 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="mono-label text-[9px]">MCP SERVER URL</span>
          <a href={MCP_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-gold hover:underline">Check endpoint <ExternalLink className="size-3" /></a>
        </div>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all text-xs leading-5 text-inkmuted">{MCP_URL}</code>
          <button type="button" onClick={copyUrl} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line2 px-3 py-2 text-xs font-medium hover:bg-ink/5" aria-label="Copy Claude MCP URL">
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-inkfaint">Remote MCP availability and authentication options depend on your Claude plan and client. The server requires your personal Meridian Bearer API key.</p>
    </section>
  );
}
export default ClaudeCard;
