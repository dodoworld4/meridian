"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, FileCheck2, ListChecks, Radio, Users } from "lucide-react";
import type { PlanTier } from "@/lib/entitlements";
import Nav from "./nav";
import Footer from "./footer";
import { LiveDeskPreview } from "./live-desk-preview";
import { ResearchBox } from "./research-box";
import { PricingTable } from "./pricing-table";
import { SectionFaq } from "./faq";

const SECTION_ANCHORS = ["product", "try", "workflow", "capabilities", "pricing", "top"];

const STEPS = [
  {
    step: "01",
    title: "Source & verify",
    body: "Describe your ICP, import a CSV/Excel list, or pull from Apollo and Lusha with your own API key. Current role and employer are verified against public pages.",
  },
  {
    step: "02",
    title: "Research & score",
    body: "Meridian builds a structured brief per prospect — fit score, observed buying signals, ICP constraint check, and source URLs attached beside every claim.",
  },
  {
    step: "03",
    title: "Execute from one queue",
    body: "Work overdue follow-ups and 85+ hot leads from a split-pane desk with assembled call scripts, draft first emails, and one-click outcome logging.",
  },
];

const CAPABILITIES = [
  {
    icon: ListChecks,
    title: "Prioritized execution queue",
    body: "Follow-ups due surface first, followed by highest-fit researched briefs. Keyboard-first navigation (j/k, ⌘K) keeps reps moving without modal hops.",
  },
  {
    icon: FileCheck2,
    title: "Source-linked research briefs",
    body: "Every signal, role check, and fit statement carries the public URL it came from. Missing evidence stays flagged — never invented as a signal.",
  },
  {
    icon: Radio,
    title: "Buying signal tracking",
    body: "Surface hiring sprees, funding rounds, leadership changes, and market expansions across active campaigns before deciding who gets today's outreach.",
  },
  {
    icon: Users,
    title: "Shared team workspaces",
    body: "Split campaign queues across reps, review outcome history, save recurring playbooks, and keep learnings inside Sales Memory as your team dials.",
  },
];

const FACTS = [
  { value: "100%", label: "Sourced claims", sub: "Public URL beside each finding" },
  { value: "0", label: "Auto-sent emails", sub: "You review every draft first" },
  { value: "20", label: "Free trial briefs", sub: "No card required to start" },
  { value: "4", label: "Import routes", sub: "CSV, Excel, Apollo, Lusha" },
];

export default function MeridianLanding({
  signedIn,
  onNavigate,
  onSelectPlan,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
  onSelectPlan?: (plan: PlanTier) => void;
}) {
  useEffect(() => {
    const anchor = window.location.hash.replace(/^#\/?/, "");
    if (!SECTION_ANCHORS.includes(anchor)) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div id="top" className="vos min-h-screen bg-[#f7f7f8] text-[#111318]">
      <Nav tone="light" signedIn={signedIn} onNavigate={onNavigate} />

      <main>
        {/* HERO — Crisp architectural light hero + real interactive Execution Desk */}
        <section className="border-b border-[#e5e7eb] bg-[#f7f7f8] px-5 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-[12px] text-[#4b5563]">
                <span className="size-1.5 rounded-full bg-[#10b981]" aria-hidden="true" />
                <span>Meridian OS</span>
                <span className="text-[#d1d5db]">·</span>
                <span className="text-[#1d4ed8]">Execution queue &amp; live briefs</span>
              </div>

              <h1 className="mt-6 text-[clamp(38px,6vw,64px)] font-semibold leading-[1.04] tracking-[-0.035em] text-[#111318]">
                Know who to call.
                <br />
                And why — with proof.
              </h1>

              <p className="mx-auto mt-5 max-w-xl text-[16.5px] leading-relaxed text-[#4b5563] sm:text-[18px]">
                Meridian researches your target buyers from public sources, ranks them by fit and timing, and turns your morning into a focused call queue.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate(signedIn ? "app" : "signup")}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-[#111318] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#272b35]"
                >
                  {signedIn ? "Open workspace" : "Start free trial"}
                  <ArrowRight className="size-4" />
                </button>
                <a
                  href="#try"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-[#d1d5db] bg-white px-5 text-[13.5px] font-medium text-[#111318] transition-colors hover:bg-[#f9fafb]"
                >
                  Try on your ICP
                </a>
                <Link
                  href="/research/product"
                  className="inline-flex h-10 items-center gap-1 rounded-md px-3 text-[13.5px] font-medium text-[#4b5563] transition-colors hover:text-[#111318]"
                >
                  Explore product <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Interactive live preview of the actual Execution Desk */}
            <div className="mt-12 sm:mt-14">
              <LiveDeskPreview />
            </div>
          </div>
        </section>

        {/* TRUST FACTS — Clean architectural hairline grid */}
        <section aria-label="Product principles" className="border-b border-[#e5e7eb] bg-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-[#e5e7eb] sm:grid-cols-4 sm:divide-y-0">
            {FACTS.map((fact) => (
              <div key={fact.label} className="px-6 py-7 text-center sm:text-left">
                <p className="font-mono text-[26px] font-semibold tracking-[-0.03em] text-[#111318]">
                  {fact.value}
                </p>
                <p className="mt-1 text-[13px] font-medium text-[#111318]">{fact.label}</p>
                <p className="mt-0.5 text-[12px] text-[#6b7280]">{fact.sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* TRY IT LIVE — Real ICP Research Preview Widget */}
        <section id="try" className="border-b border-[#e5e7eb] bg-[#f7f7f8] px-5 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
                Try it live
              </p>
              <h2 className="mt-2.5 text-[clamp(26px,4vw,38px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
                Test Meridian on your buyer profile
              </h2>
              <p className="mt-3 text-[15.5px] text-[#4b5563]">
                Describe who you sell to and preview sample ranked prospects with buying signals and source-linked briefs — no signup required.
              </p>
            </div>
            <div className="mt-8 flex justify-center">
              <ResearchBox />
            </div>
          </div>
        </section>

        {/* WORKFLOW — 3 clean architectural steps */}
        <section id="workflow" className="border-b border-[#e5e7eb] bg-white px-5 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-xl">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
                How it works
              </p>
              <h2 className="mt-2.5 text-[clamp(26px,4vw,38px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
                From raw list to ready-to-dial queue
              </h2>
            </div>

            <div className="mt-10 grid overflow-hidden rounded-xl border border-[#e5e7eb] bg-[#e5e7eb] gap-px md:grid-cols-3">
              {STEPS.map((item) => (
                <article key={item.step} className="bg-white p-6 sm:p-7">
                  <span className="inline-flex rounded border border-[#e5e7eb] bg-[#f7f7f8] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4b5563]">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-[#111318]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-[#4b5563]">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CAPABILITIES — 4 hairline cards */}
        <section id="capabilities" className="border-b border-[#e5e7eb] bg-[#f7f7f8] px-5 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
                  Workspace
                </p>
                <h2 className="mt-2.5 text-[clamp(26px,4vw,38px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
                  Built for focused outbound teams
                </h2>
              </div>
              <Link
                href="/research/method"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#1d4ed8] hover:underline"
              >
                Read the research method <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {CAPABILITIES.map(({ icon: Icon, title, body }) => (
                <article key={title} className="rounded-xl border border-[#e5e7eb] bg-white p-6">
                  <span className="grid size-8 place-items-center rounded-md border border-[#e5e7eb] bg-[#f7f7f8] text-[#111318]">
                    <Icon className="size-4" />
                  </span>
                  <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-[#111318]">
                    {title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#4b5563]">
                    {body}
                  </p>
                </article>
              ))}
            </div>

            {/* Managed Research callout */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e5e7eb] bg-white px-6 py-5">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#047857]">
                  Managed research
                </p>
                <p className="mt-1 text-[15px] font-semibold text-[#111318]">
                  Prefer human-reviewed lists? Request 3 prospects researched for your brief.
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#6b7280]">
                  <span className="inline-flex items-center gap-1"><Check className="size-3 text-[#047857]" /> Named decision-maker</span>
                  <span className="inline-flex items-center gap-1"><Check className="size-3 text-[#047857]" /> Source-linked fit check</span>
                  <span className="inline-flex items-center gap-1"><Check className="size-3 text-[#047857]" /> No payment required</span>
                </p>
              </div>
              <Link
                href="/research/managed"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#d1d5db] bg-[#f7f7f8] px-4 text-[13px] font-medium text-[#111318] transition-colors hover:bg-white"
              >
                Request sample <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* PRICING PREVIEW */}
        <section id="pricing" className="border-b border-[#e5e7eb] bg-white px-5 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
                Pricing
              </p>
              <h2 className="mt-2.5 text-[clamp(26px,4vw,38px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#111318]">
                Transparent monthly brief allowances
              </h2>
              <p className="mt-3 text-[15px] text-[#4b5563]">
                Start free with 20 research briefs. Imports and discovery never consume briefs.
              </p>
            </div>
            <div className="mt-10">
              <PricingTable onSelectPlan={onSelectPlan} surface="pricing" />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <div className="border-b border-[#e5e7eb] bg-[#f7f7f8]">
          <SectionFaq />
        </div>

        {/* CLOSING CTA */}
        <section className="bg-white px-5 py-20 sm:px-6">
          <div className="mx-auto max-w-4xl rounded-2xl border border-[#e5e7eb] bg-[#f7f7f8] px-6 py-12 text-center sm:px-12 sm:py-16">
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
              Get started
            </p>
            <h2 className="mt-3 text-[clamp(28px,4.2vw,42px)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#111318]">
              Stop calling blind.
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-[15.5px] text-[#4b5563]">
              Open a free workspace, run your first research queue, and inspect every source before you reach out.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate(signedIn ? "app" : "signup")}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-[#111318] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#272b35]"
              >
                {signedIn ? "Open workspace" : "Start free trial"}
                <ArrowRight className="size-4" />
              </button>
              <Link
                href="/contact"
                className="inline-flex h-10 items-center rounded-md border border-[#d1d5db] bg-white px-5 text-[13.5px] font-medium text-[#111318] transition-colors hover:bg-[#f9fafb]"
              >
                Book a demo
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
