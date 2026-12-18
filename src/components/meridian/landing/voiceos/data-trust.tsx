"use client";

<<<<<<< HEAD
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
=======
import { LockToggle, Reveal, Toggle } from "./ui";

/* ---------------------------- twinkling stars ----------------------------- */

const STARS = Array.from({ length: 46 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 23 + 7) % 62,
  size: i % 5 === 0 ? 2.5 : 1.5,
  delay: (i % 9) * 0.6,
  dur: 3 + (i % 5),
}));

function Stars() {
  return (
    <div className="pointer-events-none absolute inset-0">
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            animation: `vos-twinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

/* --------------------------- settings-style card --------------------------- */

function PolicyRow({ label, on = true }: { label: string; on?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-[#f1f3f6] px-5 py-3.5 last:border-b-0">
      <span className="text-[14px] text-[#111827]">{label}</span>
      <Toggle on={on} />
    </div>
  );
}

function PolicyCard() {
  return (
    <div className="mx-auto mt-14 w-full max-w-[440px] overflow-hidden rounded-[20px] bg-white text-left shadow-[0_0_0_1px_rgba(15,23,42,0.1),0_30px_80px_-20px_rgba(0,0,0,0.6)]">
      {/* titlebar */}
      <div className="relative flex items-center justify-center border-b border-[#f1f3f6] bg-white px-4 py-3.5">
        <div className="absolute left-4 flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        </div>
        <span className="text-[13.5px] font-semibold text-[#0a0a0a]">
          Data policy
        </span>
      </div>

      <div className="px-5 pb-2 pt-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9aa0a6]">
          By default
        </p>
      </div>
      <div className="px-5">
        <div className="rounded-xl border border-[#f1f3f6]">
          <PolicyRow label="Public sources only" on />
          <PolicyRow label="No login-walled scraping" on />
          <PolicyRow label="Source link on every claim" on />
        </div>
      </div>

      <div className="px-5 pb-2 pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9aa0a6]">
          Optional sharing
        </p>
      </div>
      <div className="px-5 pb-2">
        <div className="rounded-xl border border-[#f1f3f6]">
          <PolicyRow label="Weekly digest email" on={false} />
        </div>
      </div>

      <p className="px-5 pb-5 pt-1 text-[11px] leading-relaxed text-[#9aa0a6]">
        You can export or delete your workspace data at any time.
      </p>
    </div>
  );
}

/* -------------------------------- section --------------------------------- */

export function SectionDataTrust() {
  return (
    <section id="intelligence" className="px-3 py-14 sm:px-4">
      <div className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[48px] bg-[#050b18] px-6 py-24 sm:px-14 sm:py-28">
        {/* horizon glow */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-[radial-gradient(60%_100%_at_50%_100%,rgba(18,111,246,0.28),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[radial-gradient(35%_80%_at_75%_100%,rgba(94,140,220,0.22),transparent_70%)]" />
        <Stars />

        <div className="relative text-center">
          <Reveal className="flex justify-center">
            <span className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-white/[0.07] py-2 pl-5 pr-2.5 backdrop-blur-md">
              <span className="text-[14px] font-medium text-white">
                Data policy
              </span>
              <LockToggle />
            </span>
          </Reveal>

          <Reveal delay={0.1}>
            <h2 className="mx-auto mt-8 max-w-2xl text-[clamp(42px,6vw,72px)] font-bold leading-[1.05] tracking-[-0.03em] text-white">
              Only public.
              <br />
              Always checkable.
            </h2>
          </Reveal>

          <Reveal delay={0.18}>
            <p className="mx-auto mt-6 max-w-xl text-[19px] leading-relaxed text-white/70">
              Every claim in a Meridian brief links back to its source. Nothing
              behind logins, nothing scraped, nothing you can&rsquo;t verify
              yourself in one click.
            </p>
          </Reveal>

          <Reveal delay={0.26}>
            <PolicyCard />
          </Reveal>
>>>>>>> origin/main
        </div>
      </div>
    </section>
  );
}
