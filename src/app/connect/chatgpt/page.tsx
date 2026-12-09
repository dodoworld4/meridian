import type { Metadata } from "next";
import Link from "next/link";
import { CHATGPT_MCP_PATH } from "@/lib/chatgpt-connector";

export const metadata: Metadata = {
  title: "Connect ChatGPT to Meridian",
  description: "Link ChatGPT to your Meridian account and save prospect research to your dashboard.",
};

export default function ConnectChatGptPage() {
  return (
    <main className="min-h-screen bg-[#100d19] px-5 py-12 text-[#f2ede3] sm:py-20">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm font-semibold tracking-wide text-[#d8c7ff]">Meridian</Link>
        <h1 className="mt-7 text-4xl font-semibold tracking-tight sm:text-5xl">Connect ChatGPT</h1>
        <p className="mt-4 text-base leading-7 text-white/70">
          Research prospects in ChatGPT, then find the campaigns, sourced leads and email drafts in your Meridian dashboard.
        </p>
        <ol className="mt-9 list-decimal space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] py-6 pl-10 pr-5 text-sm leading-7 sm:pl-12">
          <li>Open <strong>Integrations → ChatGPT</strong> in your Meridian dashboard and copy the MCP server URL. It ends in <code>{CHATGPT_MCP_PATH}</code>.</li>
          <li>On ChatGPT web, open <strong>Plugins → + → Add custom MCP server</strong>. Enter <strong>Meridian</strong> as the name and paste the URL under <strong>Connection</strong>.</li>
          <li>Select <strong>OAuth</strong>. If asked how to register the client, choose <strong>Dynamic Client Registration</strong>. Create and install the plugin.</li>
          <li>Select Meridian in a chat and ask it to list your campaigns. Sign in to Meridian and choose <strong>Allow access</strong> when prompted.</li>
        </ol>
        <section className="mt-7 rounded-2xl border border-line p-5">
          <h2 className="text-lg font-semibold">Try these commands</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-inkmuted">
            <li>Show my Meridian campaigns.</li>
            <li>Find prospects for this buyer profile and save the evidence in my campaign.</li>
            <li>Draft an email for this prospect and save it to Meridian for review.</li>
          </ul>
          <p className="mt-4 text-sm text-inkmuted">The Meridian connection stores research and drafts. Mail sent through a separate email app does not automatically appear in Meridian.</p>
        </section>
        <p className="mt-5 text-sm leading-6 text-white/65">
          Custom MCP server access depends on your ChatGPT account and workspace permissions. You can revoke access from Meridian’s Integrations page.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href="/#/app/integrations" className="rounded-lg bg-[#d8c7ff] px-4 py-3 text-sm font-semibold text-[#21142e]">Open Meridian integrations</a>
          <a href="https://chatgpt.com/" className="rounded-lg border border-white/20 px-4 py-3 text-sm font-semibold">Open ChatGPT</a>
        </div>
      </div>
    </main>
  );
}
