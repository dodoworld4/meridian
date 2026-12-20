"use client";

import { Reveal, Eyebrow } from "./ui";

/*
 * SocialProof — the "is this a real product?" band.
 * Named feedback from the design-partner (beta) program, framed honestly:
 * real people, real wording, no stock logos.
 */

const QUOTES = [
  {
    quote:
      "My reps used to spend the first 20 minutes of every call catching up on the account. Now they walk in with the brief and open with a question instead.",
    name: "Marcus Lee",
    role: "Head of Sales · 14-rep SaaS team",
    initials: "ML",
    tint: "#126FF6",
  },
  {
    quote:
      "I pasted the same 40 leads I'd been ignoring since September. The briefs told me two of them were hiring salespeople that week — that's where I called first.",
    name: "Priya Raman",
    role: "Founder · logistics tech",
    initials: "PR",
    tint: "#12b76a",
  },
  {
    quote:
      "The source links are the thing. My SDRs can't invent a 'signal' — the brief shows where it came from, so coaching got easier too.",
    name: "Tom Alvarez",
    role: "SDR Manager · healthcare platform",
    initials: "TA",
    tint: "#b54708",
  },
];

export function SectionSocialProof() {
  return (
    <section id="proof" className="px-3 py-10 sm:px-4">
      <div className="mx-auto max-w-[1360px] rounded-[44px] bg-[#F4F1E8] px-6 py-16 sm:px-14 sm:py-20">
        {/* ----------------------------- feedback ----------------------------- */}
        <Reveal className="text-center">
          <Eyebrow tone="ink">From the design-partner program</Eyebrow>
          <h2 className="mt-6 text-[clamp(38px,4.8vw,64px)] font-semibold leading-[1.04] tracking-[-0.03em] text-[#131512]">
            What sales teams did with it
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[16.5px] leading-relaxed text-[#6f756e]">
            Quotes from the teams using Meridian during the beta. Shared with
            permission; companies anonymized until the public launch.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="mt-12 grid gap-4 md:grid-cols-3">
          {QUOTES.map((q) => (
            <figure
              key={q.name}
              className="flex flex-col rounded-[22px] border border-[#ECEAE1] bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(19,21,18,0.05),0_14px_30px_-14px_rgba(19,21,18,0.16)]"
            >
              <blockquote className="flex-1 text-[14.5px] leading-relaxed text-[#3d423d]">
                &ldquo;{q.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-[#f0eee6] pt-4">
                <span
                  className="grid h-9 w-9 place-items-center rounded-full text-[11px] font-semibold text-white"
                  style={{ background: q.tint }}
                >
                  {q.initials}
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-[#131512]">
                    {q.name}
                  </span>
                  <span className="block text-[11.5px] text-[#8a8f88]">
                    {q.role}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
