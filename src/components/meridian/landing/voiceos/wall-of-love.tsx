"use client";

import { AudioLines, Briefcase, Building2, Globe2, Rocket, LineChart } from "lucide-react";
import { Reveal } from "./ui";

/* SAMPLE TESTIMONIALS — role-based placeholders written for the redesign.
   Replace the quotes and roles with real customer feedback before launch. */

const quotes = [
  {
    quote:
      "Meridian told me why to call before I dialled. My first line writes itself now.",
    role: "Head of Sales, UK SaaS",
    icon: <LineChart size={15} />,
  },
  {
    quote:
      "We replaced two research tools and half a Monday morning with one search.",
    role: "Founder, B2B data startup",
    icon: <Rocket size={15} />,
  },
  {
    quote:
      "The source links are the killer feature. My reps trust it because they can check it.",
    role: "Sales director, fintech",
    icon: <Briefcase size={15} />,
  },
  {
    quote:
      "I asked for Series B software companies in the UK. Thirty seconds later I had a call list with reasons.",
    role: "SDR manager, cyber security",
    icon: <Globe2 size={15} />,
  },
  {
    quote:
      "Briefs catch the moment — the funding round, the new CRO — while it still matters.",
    role: "Account executive, HRTech",
    icon: <Building2 size={15} />,
  },
  {
    quote:
      "It is the first research tool my team actually opens every morning.",
    role: "VP Growth, logistics tech",
    icon: <LineChart size={15} />,
  },
];

function Card({ q }: { q: (typeof quotes)[number] }) {
  return (
    <figure className="w-[340px] shrink-0 rounded-3xl border border-[#eef1f5] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_28px_-12px_rgba(15,23,42,0.1)] sm:w-[380px]">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#eaf2ff] text-[#126FF6]">
          {q.icon}
        </span>
        <figcaption>
          <div className="text-[15px] font-semibold text-[#101318]">
            {q.role}
          </div>
          <div className="text-[12.5px] text-[#9aa0a6]">Meridian beta user</div>
        </figcaption>
      </div>
      <blockquote className="mt-4 text-[15px] leading-relaxed text-[#374151]">
        &ldquo;{q.quote}&rdquo;
      </blockquote>
    </figure>
  );
}

export function SectionWallOfLove() {
  return (
    <section className="relative overflow-hidden py-24">
      {/* faint aurora wash */}
      <div className="pointer-events-none absolute -left-40 top-10 h-80 w-[560px] rounded-full bg-[#dcf0ff]/50 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 top-40 h-80 w-[560px] rounded-full bg-[#e8f2ff]/50 blur-3xl" />

      <div className="relative">
        <Reveal className="px-4 text-center">
          <h2 className="text-[clamp(48px,7vw,88px)] font-bold leading-[1.02] tracking-[-0.03em] text-[#101318]">
            What early teams say
          </h2>
          <p className="mt-4 text-[19px] text-[#6b7280]">
            Founders and sales leaders are testing Meridian on real territories.
          </p>
        </Reveal>

        <Reveal delay={0.15}>
          <div className="vos-marquee group relative mt-14 overflow-hidden">
            {/* edge fades */}
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-white to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-white to-transparent" />

            <div className="vos-marquee-track flex w-max gap-5 pr-5">
              {[...quotes, ...quotes].map((q, i) => (
                <Card key={i} q={q} />
              ))}
            </div>
          </div>
        </Reveal>

        {/* social proof pill */}
        <Reveal delay={0.2} className="mt-12 flex justify-center">
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-3 rounded-full border border-[#eef1f5] bg-white py-2 pl-3 pr-6 shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_10px_30px_-10px_rgba(15,23,42,0.14)]">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0a0a0a] text-white">
                <AudioLines size={15} />
              </span>
              <span className="flex -space-x-2.5">
                {["AB", "CD", "EF"].map((t, i) => (
                  <span
                    key={t}
                    className={`grid h-9 w-9 place-items-center rounded-full border-2 border-white text-[10px] font-semibold text-white ${
                      ["bg-[#126FF6]", "bg-[#3b82f6]", "bg-[#60a5fa]"][i]
                    }`}
                  >
                    {t}
                  </span>
                ))}
              </span>
              <span className="text-[15px] font-medium text-[#101318]">
                Join the beta
              </span>
            </div>
            <p className="mt-3 text-[13px] text-[#9aa0a6]">
              Free while in private beta
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
