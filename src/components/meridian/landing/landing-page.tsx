"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUpRight, Bookmark, FileText, Focus, Link2, ScanSearch } from "lucide-react";
import { ManagedResearch } from "./managed-research";
import { ProductPricing, ProductSite } from "./product-site";

const stages = [
  { title: "Find named prospects", detail: "Start from a buyer brief, import your existing list, or source people through Apollo, Lusha, and public web research.", icon: ScanSearch },
  { title: "Review fit and timing", detail: "See the person, company, fit explanation, and public evidence together. Watch or qualify the prospect from the review panel.", icon: Focus },
  { title: "Write the first touch", detail: "Use the evidence to write an email or LinkedIn draft. Copy the draft and track the prospect in your pipeline.", icon: FileText },
];

const exampleViews = ["Fit", "Evidence", "Email draft"] as const;
type ExampleView = (typeof exampleViews)[number];

function ProspectExample() {
  const [view, setView] = useState<ExampleView>("Fit");
  return (
    <figure id="prospect-example" className="product-evidence scroll-mt-6">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-xs sm:px-6">
        <span className="inline-flex items-center gap-2 font-medium text-ink"><Focus size={15} className="text-gold" aria-hidden /> Prospect review</span>
        <span className="text-inkmuted">Illustrative example</span>
      </figcaption>
      <div className="px-5 pt-5 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="product-monogram" aria-hidden>AS</span>
            <div>
              <p className="text-lg font-semibold tracking-tight">Avery Shah</p>
              <p className="text-sm text-inkmuted">VP of Sales · Example Studio</p>
            </div>
          </div>
          <span className="rounded-md border border-goldline bg-goldsoft px-2 py-1 text-xs font-medium text-gold">Fit 85</span>
        </div>
        <div role="group" aria-label="Example review views" className="mt-5 flex flex-wrap gap-2">
          {exampleViews.map((item) => <button type="button" key={item} aria-pressed={view === item} onClick={() => setView(item)}
            className="product-tab">{item}</button>)}
        </div>
      </div>
      <div aria-live="polite" className="min-h-[180px] space-y-3 px-5 pb-5 pt-4 text-sm sm:px-6">
        {view === "Fit" && <>
          <p className="font-medium">Leads sales at a B2B software company</p>
          <div className="rounded-lg border border-goldline bg-goldsoft p-3.5">
            <p className="text-xs font-medium text-gold">Possible implication</p>
            <p className="mt-1">Hiring three sales reps may create a need to improve onboarding.</p>
          </div>
        </>}
        {view === "Evidence" && <div className="rounded-lg border border-line bg-bg2 p-3.5">
          <p className="flex items-center gap-2 font-medium"><Link2 size={15} className="text-gold" aria-hidden /> Company careers page</p>
          <p className="mt-1 text-xs text-inkmuted">Dec 1, 2026 · Example source</p>
          <p className="mt-3">The company posted three sales roles. This shows hiring activity. Buying intent remains an inference.</p>
        </div>}
        {view === "Email draft" && <div className="rounded-lg border border-line bg-bg2 p-3.5">
          <p className="font-medium">Subject · Onboarding new sales hires</p>
          <p className="mt-2 leading-relaxed text-inkmuted">Hi Avery, I saw the three sales roles on your careers page. How are you planning to ramp the new hires?</p>
        </div>}
      </div>
      <div className="flex items-center gap-2 border-t border-line px-5 py-3 text-xs text-inkmuted sm:px-6">
        <Bookmark size={14} className="text-gold" aria-hidden /> Review the source before using the draft.
      </div>
    </figure>
  );
}

export default function LandingPage({ onNavigate }: {
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <ProductSite>
      <main id="top">
        <section className="product-hero border-b border-line">
          <div className="product-frame product-hero-inner grid items-center gap-10 md:gap-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <div>
              <h1 className="product-display">Find the person.<br /><em>Know why now.</em></h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-inkmuted">Find named B2B prospects, review the evidence behind each recommendation, and write a first message grounded in what you found.</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" className="product-button" onClick={() => onNavigate("signup")}>Create a workspace <ArrowUpRight size={16} aria-hidden /></button>
                <a href="#prospect-example" className="product-link inline-flex items-center gap-2 text-sm">See a prospect brief <ArrowDown size={15} aria-hidden /></a>
              </div>
            </div>
            <ProspectExample />
          </div>
        </section>

        <section id="flow" className="product-frame product-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="product-section-title">From buyer brief to first draft.</h2>
            <Link href="/research/method" className="product-link inline-flex items-center gap-2 text-sm">Research method <ArrowUpRight size={14} aria-hidden /></Link>
          </div>
          <div className="mt-7 grid gap-3 md:grid-cols-3">
            {stages.map(({ title, detail, icon: Icon }) => <article key={title} className="product-feature rounded-2xl border border-line p-6">
              <Icon size={22} className="text-gold" aria-hidden />
              <h3 className="mt-5 text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-inkmuted">{detail}</p>
            </article>)}
          </div>
        </section>

        <section className="border-y border-line bg-bg2">
          <div className="product-frame flex flex-wrap items-center justify-between gap-6 py-8">
            <div><h2 className="text-lg font-semibold">Bring your tools with you</h2><p className="mt-1 text-sm text-inkmuted">Connect Apollo and Lusha with your own API keys, import a spreadsheet, or work with Meridian from ChatGPT.</p></div>
            <Link href="/connect/chatgpt" className="product-link inline-flex items-center gap-2 text-sm">Connect ChatGPT <ArrowUpRight size={14} aria-hidden /></Link>
          </div>
        </section>

        <ProductPricing />
        <ManagedResearch />
      </main>
    </ProductSite>
  );
}
