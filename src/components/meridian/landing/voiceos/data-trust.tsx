"use client";

import { FileSearch, Link2, ShieldCheck } from "lucide-react";

export function SectionDataTrust() {
  const items = [
    {
      icon: FileSearch,
      title: "Review the finding",
      text: "Read the brief and check what Meridian found about the prospect.",
    },
    {
      icon: Link2,
      title: "Open the source",
      text: "Follow available source links to assess the evidence yourself.",
    },
    {
      icon: ShieldCheck,
      title: "Verify before outreach",
      text: "Check uncertain details and your own data requirements before contacting anyone.",
    },
  ];

  const facts = [
    { value: "100%", label: "of claims in a brief link to their source" },
    { value: "0", label: "emails sent automatically — ever" },
    { value: "1", label: "human check before outreach: you" },
  ];

  return (
    <section id="intelligence" className="px-4 py-12">
      <div className="vos-shadow-soft mx-auto max-w-[1360px] rounded-[36px] bg-gradient-to-br from-[#0c1c33] via-[#0e2240] to-[#12305a] px-6 py-16 text-white sm:px-12">
        <div className="mx-auto max-w-5xl">
          <p className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-[#8fc0ff]">
            Research transparency
          </p>
          <h2 className="mt-3 text-[clamp(34px,4.5vw,60px)] font-bold leading-tight tracking-[-0.04em]">
            AI writes the brief. You stay the judge.
          </h2>
          <p className="mt-4 max-w-xl text-lg text-[#c6d7eb]">
            Every finding carries the source it came from, so your team can
            verify before a call instead of trusting a black box.
          </p>

          {/* honest product facts */}
          <div className="mt-10 grid gap-3 border-y border-white/12 py-8 sm:grid-cols-3">
            {facts.map((f) => (
              <div key={f.value} className="text-center sm:text-left">
                <div className="font-mono text-[40px] font-medium leading-none text-[#9bc7ff]">
                  {f.value}
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-[#c6d7eb]">
                  {f.label}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {items.map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="rounded-2xl border border-white/15 bg-white/[0.07] p-5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/10 text-[#9bc7ff]">
                  <Icon size={18} aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#c6d7eb]">
                  {text}
                </p>
              </article>
            ))}
          </div>
          <a
            href="/privacy"
            className="mt-6 inline-block text-sm text-[#b6d5ff] underline underline-offset-4 hover:text-white"
          >
            Read the privacy policy
          </a>
        </div>
      </div>
    </section>
  );
}
