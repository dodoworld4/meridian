"use client";

import { FileSearch, Link2, ShieldCheck } from "lucide-react";
import { Eyebrow, Reveal } from "./ui";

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
    <section id="intelligence" className="px-3 py-6 sm:px-4">
      <Reveal className="mx-auto max-w-[1360px]">
        <div className="rounded-[44px] bg-[#E4F0FA] px-6 py-16 sm:px-14 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <Eyebrow tone="blue">Research transparency</Eyebrow>
            <h2 className="mt-6 max-w-2xl text-[clamp(38px,4.8vw,64px)] font-semibold leading-[1.04] tracking-[-0.03em] text-[#131512]">
              AI writes the brief.{" "}
              <span className="text-[#126FF6]">You stay the judge.</span>
            </h2>
            <p className="mt-4 max-w-xl text-[18px] leading-relaxed text-[#45586b]">
              Every finding carries the source it came from, so your team can
              verify before a call instead of trusting a black box.
            </p>

            {/* honest product facts */}
            <div className="mt-12 grid gap-6 border-y border-[#c9dcec] py-10 sm:grid-cols-3">
              {facts.map((f) => (
                <div key={f.value}>
                  <div className="text-[52px] font-semibold leading-none tracking-[-0.03em] text-[#126FF6]">
                    {f.value}
                  </div>
                  <p className="mt-3 max-w-[240px] text-[14.5px] leading-relaxed text-[#45586b]">
                    {f.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-10 grid gap-3 md:grid-cols-3">
              {items.map(({ icon: Icon, title, text }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-[#d7e6f2] bg-white p-5"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#e6eef8] bg-[#f2f7ff] text-[#126FF6]">
                    <Icon size={18} aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold text-[#131512]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5f6660]">
                    {text}
                  </p>
                </article>
              ))}
            </div>
            <a
              href="/privacy"
              className="mt-7 inline-block text-sm font-medium text-[#126FF6] underline underline-offset-4 hover:text-[#0d61e0]"
            >
              Read the privacy policy
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
