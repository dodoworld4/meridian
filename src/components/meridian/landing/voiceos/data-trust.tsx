"use client";

import { FileSearch, Link2, ShieldCheck } from "lucide-react";

export function SectionDataTrust() {
  const items = [
    { icon: FileSearch, title: "Review the finding", text: "Read the brief and check what Meridian found about the prospect." },
    { icon: Link2, title: "Open the source", text: "Follow available source links to assess the evidence yourself." },
    { icon: ShieldCheck, title: "Verify before outreach", text: "Check uncertain details and your own data requirements before contacting anyone." },
  ];
  return (
    <section id="intelligence" className="px-4 py-12">
      <div className="mx-auto max-w-[1360px] rounded-[32px] bg-[#0c1c33] px-6 py-16 text-white sm:px-12">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-semibold text-[#9bc7ff]">Research transparency</p>
          <h2 className="mt-3 text-[clamp(34px,4.5vw,60px)] font-bold leading-tight tracking-[-0.04em]">Check the evidence.</h2>
          <p className="mt-4 max-w-xl text-lg text-[#c6d7eb]">Use the sources and verification notes in a brief to decide what deserves a closer look.</p>
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {items.map(({icon: Icon, title, text}) => <article key={title} className="rounded-2xl border border-white/20 bg-white/5 p-5">
              <Icon size={22} className="text-[#9bc7ff]" aria-hidden />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#c6d7eb]">{text}</p>
            </article>)}
          </div>
          <a href="/privacy" className="mt-6 inline-block text-sm text-[#b6d5ff] underline">Read the privacy policy</a>
        </div>
      </div>
    </section>
  );
}
