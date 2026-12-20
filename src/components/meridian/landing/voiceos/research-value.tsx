"use client";

import { FileSearch, Link2, Mail, Users } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";
import HeroDemo from "./hero-demo";

export function ResearchValue() {
  return (
    <section id="product" className="px-4 pb-20 pt-14 sm:px-4">
      {/* big Clay-style headline over the live demo window */}
      <div className="mx-auto max-w-4xl text-center">
        <Reveal>
          <Eyebrow tone="blue">What is Meridian?</Eyebrow>
          <h2 className="mt-6 text-[clamp(40px,5.6vw,72px)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#131512]">
            A researched brief for every lead —
            <br className="hidden sm:block" /> not just a list of names.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-[18px] leading-relaxed text-[#5f6660]">
            Meridian is an AI research agent for outbound sales. It reads public
            sources about each prospect, connects the evidence to what you sell,
            and hands you a brief you can verify yourself.
          </p>
        </Reveal>
      </div>

      {/* the live product demo, framed like a Clay product shot */}
      <Reveal delay={0.08} className="mx-auto mt-12 max-w-[1220px]">
        <div className="vos-shadow-window overflow-hidden rounded-[22px] bg-white">
          <HeroDemo />
        </div>
        <p className="mt-4 text-center text-[12px] italic text-[#8a8f88]">
          A sample research run, played live — select leads, run the agent,
          review the brief. This is the workspace you log into.
        </p>
      </Reveal>

      {/* sky-blue split card: worked example + what you can ask */}
      <Reveal delay={0.04} className="mx-auto mt-16 max-w-[1360px]">
        <div className="rounded-[40px] bg-[#EAF3FB] px-6 py-12 sm:px-12 sm:py-16 lg:grid lg:grid-cols-[0.95fr_1fr] lg:gap-10">
          <div>
            <Eyebrow tone="blue">A worked example</Eyebrow>
            <h3 className="mt-6 text-[clamp(26px,3vw,38px)] font-semibold leading-tight tracking-[-0.02em] text-[#131512]">
              You sell onboarding software.{" "}
              <span className="text-[#126FF6]">
                Is this VP worth the call?
              </span>
            </h3>
            <p className="mt-4 max-w-xl leading-relaxed text-[#45586b]">
              Your list includes a VP of Sales at a software company. A relevant
              question: is their team growing, and could onboarding be a
              priority? Meridian gathers the public evidence, and flags what is
              still a guess — so you decide.
            </p>
            <div className="mt-6 rounded-2xl border border-[#cbdcf3] bg-white p-5">
              <p className="font-semibold text-[#131512]">Your next step</p>
              <p className="mt-2 leading-relaxed text-[#45586b]">
                Check the hiring evidence before mentioning growth. If it holds
                up, use it to ask about onboarding new reps. If it does not,
                leave that claim out of the email.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7f9cc4]">
                Sources you would check
              </span>
              {["Careers page", "Funding news", "Company blog"].map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#cbdcf3] bg-white px-3 py-1 text-[12px] font-medium text-[#33517b]"
                >
                  <Link2 size={12} className="text-[#126FF6]" />
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-10 space-y-3 lg:mt-0">
            {[
              {
                icon: Users,
                title: "Why this person?",
                text: "Fit reasoning connects the prospect’s role and company to your offer.",
              },
              {
                icon: FileSearch,
                title: "Why reach out now?",
                text: "Research looks for relevant public signals. Missing evidence is a gap to verify, not buying intent.",
              },
              {
                icon: Link2,
                title: "What supports it?",
                text: "Available source links and verification notes help you check the findings.",
              },
              {
                icon: Mail,
                title: "What should I say?",
                text: "Use the brief to draft a relevant opening, then review and edit it before outreach.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="flex gap-4 rounded-2xl border border-[#e2ecef] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(19,21,18,0.04),0_14px_30px_-14px_rgba(19,21,18,0.16)]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e6eef8] bg-[#f2f7ff] text-[#126FF6]">
                  <Icon aria-hidden size={18} />
                </span>
                <div>
                  <h4 className="font-semibold text-[#131512]">{title}</h4>
                  <p className="mt-1 leading-relaxed text-[#5f6660]">{text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Reveal>

      {/* cream card: the Apollo story */}
      <Reveal delay={0.04} className="mx-auto mt-5 max-w-[1360px]">
        <div className="rounded-[40px] bg-[#F4F1E8] px-6 py-12 sm:px-12 sm:py-14">
          <Eyebrow tone="ink">Already use Apollo?</Eyebrow>
          <h3 className="mt-6 max-w-2xl text-[clamp(26px,3vw,38px)] font-semibold leading-tight tracking-[-0.02em] text-[#131512]">
            Keep your list.{" "}
            <span className="text-[#126FF6]">Add context before outreach.</span>
          </h3>
          <p className="mt-4 max-w-3xl leading-relaxed text-[#5f6660]">
            Connect your own Apollo API key or import a CSV, then research
            selected leads in Meridian. The reason to add Meridian is the brief
            and the workflow around it: review fit, check evidence, prepare an
            email and track the next action in a campaign.
          </p>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#8a8f88]">
            Apollo access depends on your Apollo plan. Meridian does not replace
            those permissions or guarantee contact details, buying intent or
            replies.
          </p>
        </div>
      </Reveal>
    </section>
  );
}
