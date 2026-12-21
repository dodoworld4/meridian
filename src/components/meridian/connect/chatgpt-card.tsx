"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, MessageSquareText } from "lucide-react";

const ACTIONS_URL = typeof window !== "undefined" ? `${window.location.origin}/api/v1/openapi.json` : "https://meridian-meridian-801e.vercel.app/api/v1/openapi.json";

export function ChatGptCard() {
  const [copied, setCopied] = useState(false);

  async function copyActionsUrl() {
    try {
      await navigator.clipboard.writeText(ACTIONS_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="glass rounded-2xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line2 bg-bg2 text-inkmuted">
          <MessageSquareText className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold tracking-tight text-ink">Connect to ChatGPT</h3>
          <p className="mt-1 text-sm leading-6 text-inkmuted">
            Let your own ChatGPT research prospects and save evidence-backed leads, briefs and email drafts in Meridian.
          </p>
        </div>
        <span className="rounded-full border border-goldline bg-goldsoft px-2.5 py-1 text-[11px] font-medium text-gold2">
          Custom GPT
        </span>
      </div>

      <ol className="mt-5 space-y-3 text-sm">
        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bg2 text-xs font-semibold text-inkmuted">1</span>
          <span className="leading-6 text-inkmuted">Open ChatGPT → Explore GPTs → Create, then open Configure.</span>
        </li>
        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bg2 text-xs font-semibold text-inkmuted">2</span>
          <span className="leading-6 text-inkmuted">Under Actions, create a new action and import the OpenAPI URL below.</span>
        </li>
        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bg2 text-xs font-semibold text-inkmuted">3</span>
          <span className="leading-6 text-inkmuted">Choose API Key → Bearer and paste your Meridian key from Developer settings.</span>
        </li>
        <li className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-bg2 text-xs font-semibold text-inkmuted">4</span>
          <span className="leading-6 text-inkmuted">Paste the instructions from the setup guide, save your GPT and test with “Connect to my Meridian workspace”.</span>
        </li>
      </ol>

      <div className="mt-5 rounded-xl border border-line bg-bg2 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="mono-label">Actions import URL</span>
          <a
            href={ACTIONS_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-gold2 hover:text-gold"
          >
            Open schema <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </div>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all text-xs leading-5 text-inkmuted">{ACTIONS_URL}</code>
          <button
            type="button"
            onClick={copyActionsUrl}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line2 bg-panel px-3 py-2 text-xs font-medium text-ink transition hover:bg-bg2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Copy ChatGPT Actions import URL"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-inkfaint">
        Your API key stays in ChatGPT's Action authentication settings. Never add it to the import URL or share it in a conversation.
      </p>
    </section>
  );
}

export default ChatGptCard;
