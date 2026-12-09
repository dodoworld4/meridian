"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, FileText, Filter, Search, Target } from "lucide-react";
import { ManagedResearch } from "./managed-research";
import { PublicPricing } from "./public-pricing";
import { PublicShell } from "./public-shell";

const stages = [
  { title: "Define your buyer", description: "Start with the role, company and market you sell to. Import an existing list or discover people on the web.", icon: Target },
  { title: "Review the evidence", description: "Check the person’s role, see why they fit, and open the sources behind each buying signal.", icon: Search },
  { title: "Draft your first message", description: "Turn the research into an opening line, save an email draft, and track the prospect in your pipeline.", icon: FileText },
];

const example = {
  Prospect: {
    heading: "Avery Shah",
    text: "VP of Sales at Example Studio",
    detail: "Fit: leads the sales team at a B2B software company and owns the onboarding process.",
  },
  Evidence: {
    heading: "Three sales roles posted",
    text: "Source type: the company’s careers page",
    detail: "Possible implication: the team may be reviewing how it ramps new hires. Confirm this in conversation.",
  },
  Draft: {
    heading: "Onboarding new sales hires",
    text: "Example opening line",
    detail: "Saw the three sales roles on your careers page. How are you planning to ramp the new hires?",
  },
} as const;

function ProspectExample() {
  const [view, setView] = useState<keyof typeof example>("Prospect");
  return (
    <figure className="meridian-example">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <span className="flex items-center gap-2 text-sm font-semibold"><Filter size={16} className="text-gold" aria-hidden /> Prospect brief</span>
        <figcaption className="text-xs text-inkmuted">Illustrative example</figcaption>
      </div>
      <div role="group" aria-label="Prospect brief views" className="flex flex-wrap gap-2 px-5 pt-5">
        {(Object.keys(example) as (keyof typeof example)[]).map((item) => <button key={item} type="button"
          aria-pressed={view === item} onClick={() => setView(item)} className="meridian-preview-tab">{item}</button>)}
      </div>
      <div className="min-h-[190px] px-5 pb-6 pt-5 sm:px-6" aria-live="polite">
        <p className="text-2xl font-semibold leading-tight tracking-tight">{example[view].heading}</p>
        <p className="mt-1.5 text-sm text-inkmuted">{example[view].text}</p>
        <p className="mt-5 max-w-sm border-l-2 border-goldline pl-4 text-sm leading-relaxed">{example[view].detail}</p>
      </div>
    </figure>
  );
}

export default function LandingPage({ onNavigate }: {
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <PublicShell>
      <main id="top">
        <section className="meridian-hero border-b border-line">
          <div className="meridian-frame relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12 lg:py-24">
            <div>
              <h1 className="meridian-display">Find the right people.<br />Know <span>why now.</span></h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-inkmuted">Discover named B2B prospects, check the sources behind each recommendation, and draft an email with a reason to reach out.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" className="meridian-action" onClick={() => onNavigate("signup")}>Create a workspace <ArrowUpRight size={16} aria-hidden /></button>
                <Link href="/research/managed" className="meridian-nav-link inline-flex items-center gap-2 text-sm font-medium">Try three researched prospects <ArrowRight size={15} aria-hidden /></Link>
              </div>
            </div>
            <ProspectExample />
          </div>
        </section>

        <section id="flow" className="meridian-frame meridian-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="meridian-section-heading">From buyer brief to first draft</h2>
            <Link href="/research/method" className="meridian-nav-link inline-flex items-center gap-1.5 text-sm">How Meridian researches <ArrowUpRight size={14} aria-hidden /></Link>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {stages.map(({ icon: Icon, title, description }) => <article key={title} className="rounded-2xl border border-line bg-panel p-6">
              <Icon size={21} className="text-gold" aria-hidden />
              <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-inkmuted">{description}</p>
            </article>)}
          </div>
        </section>

        <PublicPricing />
        <ManagedResearch />
      </main>
    </PublicShell>
  );
}
