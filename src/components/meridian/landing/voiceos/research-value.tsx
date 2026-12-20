"use client";

import { FileSearch, Link2, Mail, Users } from "lucide-react";
import { Reveal, Eyebrow } from "./ui";

export function ResearchValue() {
  return (
    <section id="product" className="px-4 py-20">
      <div className="mx-auto max-w-5xl">
        <Reveal className="text-center">
          <Eyebrow>What is Meridian?</Eyebrow>
          <h2 className="mt-4 text-[clamp(36px,5vw,60px)] font-semibold leading-tight tracking-tight text-[#101318]">
            A researched brief for every lead —
            <br className="hidden sm:block" /> not just a list of names.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[#374151]">
            Meridian is an AI research agent for outbound sales. It reads public
            sources about each prospect, connects the evidence to what you sell,
            and hands you a brief you can verify yourself — so a rep opens the
            first call already knowing the context.
          </p>
        </Reveal>
        <Reveal className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl bg-[#edf5ff] p-7 shadow-[0_24px_60px_-34px_rgba(18,111,246,0.5)] sm:p-9">
            <p className="text-sm font-semibold text-[#126FF6]">Illustrative example · not a live research result</p>
            <h3 className="mt-5 text-2xl font-semibold text-[#101318]">You sell sales onboarding software.</h3>
            <p className="mt-4 leading-relaxed text-[#374151]">
              Your list includes a VP of Sales at a software company. A relevant
              question: is their team growing, and could onboarding be a priority?
            </p>
            <div className="mt-6 rounded-2xl border border-[#cbdcf3] bg-white p-5">
              <p className="font-semibold text-[#101318]">Your next step</p>
              <p className="mt-2 leading-relaxed text-[#374151]">
                Check the hiring evidence before mentioning growth. If it holds up,
                use it to ask about onboarding new reps. If it does not, leave that
                claim out of the email.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7f9cc4]">
                Sources you would check
              </span>
              {["Careers page", "Funding news", "Company blog"].map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full border border-[#cbdcf3] bg-white/75 px-3 py-1 text-[12px] font-medium text-[#33517b]">
                  <Link2 size={12} className="text-[#126FF6]" />
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {[
              { icon: Users, title: "Why this person?", text: "Fit reasoning connects the prospect’s role and company to your offer." },
              { icon: FileSearch, title: "Why reach out now?", text: "Research looks for relevant public signals. Missing evidence is a gap to verify, not buying intent." },
              { icon: Link2, title: "What supports it?", text: "Available source links and verification notes help you check the findings." },
              { icon: Mail, title: "What should I say?", text: "Use the brief to draft a relevant opening, then review and edit it before outreach." },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title} className="flex gap-4 rounded-2xl border border-[#e3eaf3] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_14px_30px_-14px_rgba(15,23,42,0.18)]">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e6eef8] bg-[#f2f7ff] text-[#126FF6]">
                  <Icon aria-hidden size={18} />
                </span>
                <div><h3 className="font-semibold text-[#101318]">{title}</h3><p className="mt-1 leading-relaxed text-[#374151]">{text}</p></div>
              </article>
            ))}
          </div>
        </Reveal>
        <Reveal className="mt-8 rounded-3xl bg-[#0c1c33] p-7 text-white sm:p-9">
          <p className="text-sm font-semibold text-[#9bc7ff]">Already use Apollo?</p>
          <h3 className="mt-3 text-2xl font-semibold">Keep your list. Add context before outreach.</h3>
          <p className="mt-4 max-w-3xl leading-relaxed text-[#d3e2f4]">
            Connect your own Apollo API key or import a CSV, then research selected
            leads in Meridian. The reason to add Meridian is the brief and the
            workflow around it: review fit, check evidence, prepare an email and
            track the next action in a campaign.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#b8cee8]">
            Apollo access depends on your Apollo plan. Meridian does not replace
            those permissions or guarantee contact details, buying intent or replies.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
