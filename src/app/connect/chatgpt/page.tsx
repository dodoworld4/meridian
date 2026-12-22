import type { Metadata } from "next";
import { CHATGPT_MCP_PATH } from "@/lib/chatgpt-connector";
import { pageMetadata } from "@/lib/site";
import { VosSiteNav, VosSiteFooter } from "@/components/meridian/landing/voiceos/site-chrome";

export const metadata: Metadata = pageMetadata({
  title: "Connect ChatGPT to Meridian",
  description: "Link ChatGPT to your Meridian account and save prospect research to your dashboard.",
  path: "/connect/chatgpt",
});

const codeClass =
  "rounded-md bg-[#f4f6f9] px-1.5 py-0.5 font-mono text-[13px] text-[#0a0a0a]";

export default function ConnectChatGptPage() {
  return (
    <div className="vos min-h-screen bg-white">
      <VosSiteNav active="/connect/chatgpt" />

      <main>
        <section className="border-b border-[#f1f3f6] px-6 pb-14 pt-36 sm:pb-16 sm:pt-44">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#126FF6]">
              ChatGPT
            </p>
            <h1 className="mt-5 text-[clamp(40px,7vw,64px)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
              Connect ChatGPT to Meridian
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-[19px] leading-relaxed text-[#4b5563]">
              Research prospects in ChatGPT, then find the campaigns, sourced leads and email drafts
              in your Meridian dashboard.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-6 py-14 sm:py-16">
          <div className="vos-shadow-soft rounded-3xl bg-white p-6 sm:p-9">
            <h2 className="text-[20px] font-semibold tracking-tight text-[#0a0a0a]">
              Set up the connection
            </h2>
            <ol className="mt-6 list-decimal space-y-4 pl-5 text-[15px] leading-relaxed text-[#4b5563] marker:font-medium marker:text-[#126FF6]">
              <li>
                Open <strong className="font-medium text-[#0a0a0a]">Integrations → ChatGPT</strong>{" "}
                in your Meridian dashboard and copy the MCP server URL. It ends in{" "}
                <code className={codeClass}>{CHATGPT_MCP_PATH}</code>.
              </li>
              <li>
                On ChatGPT web, open{" "}
                <strong className="font-medium text-[#0a0a0a]">
                  Plugins → + → Add custom MCP server
                </strong>
                . Enter <strong className="font-medium text-[#0a0a0a]">Meridian</strong> as the name
                and paste the URL under{" "}
                <strong className="font-medium text-[#0a0a0a]">Connection</strong>.
              </li>
              <li>
                Select <strong className="font-medium text-[#0a0a0a]">OAuth</strong>. If asked how
                to register the client, choose{" "}
                <strong className="font-medium text-[#0a0a0a]">Dynamic Client Registration</strong>.
                Create and install the plugin.
              </li>
              <li>
                Select Meridian in a chat and ask it to list your campaigns. Sign in to Meridian and
                choose <strong className="font-medium text-[#0a0a0a]">Allow access</strong> when
                prompted.
              </li>
            </ol>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="vos-shadow-soft rounded-3xl bg-white p-6 sm:p-7">
              <h2 className="text-[18px] font-semibold tracking-tight text-[#0a0a0a]">
                Try these commands
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14.5px] leading-relaxed text-[#4b5563]">
                <li>Show my Meridian campaigns.</li>
                <li>Find prospects for this buyer profile and save the evidence in my campaign.</li>
                <li>Draft an email for this prospect and save it to Meridian for review.</li>
              </ul>
              <p className="mt-5 text-[13.5px] leading-relaxed text-[#6b7280]">
                The Meridian connection stores research and drafts. Mail sent through a separate
                email app does not automatically appear in Meridian.
              </p>
            </div>
            <div className="vos-shadow-soft rounded-3xl bg-white p-6 sm:p-7">
              <h2 className="text-[18px] font-semibold tracking-tight text-[#0a0a0a]">
                Access and permissions
              </h2>
              <p className="mt-4 text-[14.5px] leading-relaxed text-[#4b5563]">
                Custom MCP server access depends on your ChatGPT account and workspace permissions.
                You can revoke access at any time from Meridian&rsquo;s Integrations page.
              </p>
              <p className="mt-4 font-mono text-[12px] text-[#8a94a3]">
                Server URL ends in {CHATGPT_MCP_PATH}
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              href="/#/app/integrations"
              className="inline-flex h-[48px] items-center rounded-full bg-[#126FF6] px-6 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#126FF6] focus-visible:ring-offset-2"
            >
              Open Meridian integrations
            </a>
            <a
              href="https://chatgpt.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[48px] items-center rounded-full bg-white px-6 text-[15px] font-medium text-[#0a0a0a] vos-shadow-soft transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#126FF6] focus-visible:ring-offset-2"
            >
              Open ChatGPT
            </a>
          </div>
        </section>
      </main>

      <VosSiteFooter />
    </div>
  );
}
