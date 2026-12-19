"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  Flame,
  Link2,
  Mail,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { LogoMark, Reveal } from "./ui";

type NavTarget = "pricing" | "login" | "signup" | "app";

/* ----------------------------- the brief mock ----------------------------- */

function BriefWindow() {
  return (
    <div className="relative mx-auto w-[min(1100px,94vw)]">
      {/* window with dark notch chrome */}
      <div className="vos-shadow-window overflow-hidden rounded-t-[26px]">
        {/* chrome bar + notch */}
        <div className="relative h-14 bg-[#0b0d12]">
          <div className="absolute left-1/2 top-0 flex h-9 w-72 -translate-x-1/2 items-center justify-center rounded-b-[16px] bg-[#0b0d12]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16345c] ring-1 ring-[#2b5aa6]/60" />
          </div>
        </div>

        {/* wallpaper */}
        <div className="relative bg-gradient-to-b from-[#3f83c8] via-[#5d9fd6] to-[#8fbde4] px-4 pb-0 pt-8 sm:px-8">
          <div className="vos-cloud-a pointer-events-none absolute left-[8%] top-6 h-24 w-64 rounded-full bg-white/35 blur-2xl" />
          <div className="vos-cloud-b pointer-events-none absolute right-[10%] top-16 h-28 w-80 rounded-full bg-white/30 blur-2xl" />

          {/* app window */}
          <div className="relative mx-auto w-full max-w-[980px] overflow-hidden rounded-t-2xl bg-[#fbfcfe] text-left shadow-[0_24px_80px_-16px_rgba(15,23,42,0.4)]">
            {/* app topbar */}
            <div className="flex items-center justify-between border-b border-[#eceef1] bg-white px-4 py-2.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <LogoMark size={20} />
                <span className="text-[13px] font-semibold text-[#111827]">
                  meridian
                </span>
                <span className="hidden h-4 w-px bg-[#e5e7eb] sm:block" />
                <span className="hidden truncate text-[12px] text-[#6b7280] sm:block">
                  Prospects / Sarah Whitfield
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#126FF6]/10 px-3 py-1 text-[11px] font-medium text-[#126FF6]">
                <CheckCircle2 size={12} />
                Research complete
              </span>
            </div>

            {/* body: brief + right rail */}
            <div className="flex">
              {/* brief document */}
              <div className="min-w-0 flex-1 p-4 sm:p-5">
                {/* prospect header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#126FF6] to-[#6aa8ff] text-[13px] font-semibold text-white">
                      SW
                    </span>
                    <div>
                      <div className="text-[15px] font-semibold text-[#0a0a0a]">
                        Sarah Whitfield
                      </div>
                      <div className="text-[12px] text-[#6b7280]">
                        VP Sales · Northgate Software
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#126FF6] px-3 py-1 text-[11px] font-semibold text-white">
                      <Flame size={11} /> Strong fit
                    </span>
                    <span className="hidden rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-[11px] font-medium text-[#6b7280] sm:inline-flex">
                      Fit 92 / 100
                    </span>
                  </div>
                </div>

                {/* why this person */}
                <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9aa0a6]">
                  Why this person
                </p>
                <div className="mt-2 space-y-2">
                  {[
                    {
                      text: "Sales team grew from 9 to 14 reps over two quarters — new-hire onboarding becomes a live problem at that size.",
                      src: "LinkedIn · team page",
                    },
                    {
                      text: "Owns enablement for reps across 3 offices, so a rollout she approves reaches the whole team.",
                      src: "Company blog",
                    },
                  ].map((c) => (
                    <div
                      key={c.text}
                      className="rounded-xl border border-[#eceef1] bg-white p-3"
                    >
                      <p className="text-[12.5px] leading-relaxed text-[#111827]">
                        {c.text}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#e2e6ec] bg-[#f7f9fc] px-2.5 py-0.5 text-[10px] font-medium text-[#6b7280]">
                        <Link2 size={10} className="text-[#126FF6]" />
                        Source: {c.src}
                      </span>
                    </div>
                  ))}
                </div>

                {/* recent signals */}
                <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9aa0a6]">
                  Recent signals
                </p>
                <div className="mt-2 space-y-1.5">
                  {[
                    {
                      icon: <Briefcase size={13} />,
                      text: "Careers page lists 12 open SDR roles",
                      meta: "Careers page · 4 days ago",
                    },
                    {
                      icon: <TrendingUp size={13} />,
                      text: "Raised $24M Series B to expand the sales team",
                      meta: "News · 2 weeks ago",
                    },
                    {
                      icon: <FileText size={13} />,
                      text: "Posted about reworking how new reps ramp up",
                      meta: "LinkedIn post · 6 days ago",
                    },
                  ].map((s) => (
                    <div
                      key={s.text}
                      className="flex items-center gap-2.5 rounded-xl border border-[#eceef1] bg-white px-3 py-2"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#eaf2ff] text-[#126FF6]">
                        {s.icon}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-[#111827]">
                        {s.text}
                      </span>
                      <span className="hidden shrink-0 text-[10px] text-[#9aa0a6] md:block">
                        {s.meta}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* right rail */}
              <div className="hidden w-60 shrink-0 space-y-2.5 border-l border-[#eceef1] bg-[#f8fafd] p-3.5 lg:block">
                <div className="rounded-xl border border-[#126FF6]/25 bg-white p-3 shadow-[0_6px_18px_-8px_rgba(18,111,246,0.35)]">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#126FF6]">
                    <Mail size={12} /> Draft first email
                  </p>
                  <div className="mt-2 space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-[#e2e8f2]" />
                    <div className="h-1.5 w-[92%] rounded-full bg-[#e2e8f2]" />
                    <div className="h-1.5 w-[84%] rounded-full bg-[#d7e5fb]" />
                    <div className="h-1.5 w-[60%] rounded-full bg-[#e2e8f2]" />
                  </div>
                  <p className="mt-2.5 text-[10px] leading-relaxed text-[#9aa0a6]">
                    “Hi Sarah — saw Northgate is hiring 12 SDRs while onboarding
                    across three offices…”
                  </p>
                  <span className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-[#126FF6] py-1.5 text-[11px] font-medium text-white">
                    Review draft
                  </span>
                </div>

                <div className="rounded-xl border border-[#eceef1] bg-white p-3">
                  <p className="text-[11px] font-semibold text-[#111827]">
                    Sources checked
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {["Careers page", "Funding news", "LinkedIn", "Company blog"].map(
                      (s) => (
                        <div
                          key={s}
                          className="flex items-center gap-2 text-[11px] text-[#4b5563]"
                        >
                          <CheckCircle2 size={12} className="text-[#126FF6]" />
                          {s}
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* floating status cards */}
      <motion.div
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -right-3 top-44 hidden items-center gap-2.5 rounded-2xl border border-[#eceef1] bg-white/95 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_18px_44px_-12px_rgba(15,23,42,0.3)] backdrop-blur md:flex"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#eaf2ff] text-[#126FF6]">
          <Sparkles size={15} />
        </span>
        <div>
          <div className="text-[12px] font-semibold text-[#0a0a0a]">
            Brief ready in 3 min
          </div>
          <div className="text-[10.5px] text-[#9aa0a6]">7 public sources read</div>
        </div>
      </motion.div>
      <motion.div
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="absolute -left-4 bottom-24 hidden items-center gap-2.5 rounded-2xl border border-[#eceef1] bg-white/95 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_18px_44px_-12px_rgba(15,23,42,0.3)] backdrop-blur md:flex"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#eaf2ff] text-[#126FF6]">
          <Users size={15} />
        </span>
        <div>
          <div className="text-[12px] font-semibold text-[#0a0a0a]">
            Nothing sent automatically
          </div>
          <div className="text-[10.5px] text-[#9aa0a6]">
            You review before any outreach
          </div>
        </div>
      </motion.div>

      {/* sample data caption */}
      <p className="mt-3 text-center text-[11px] italic text-[#9aa0a6]">
        Sample research brief for illustration — this is the document Meridian
        writes for each lead.
      </p>

      {/* fade the window bottom into the page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-8 h-24 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
}

/* --------------------------------- hero ----------------------------------- */

export default function Hero({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: NavTarget) => void;
}) {
  return (
    <section className="relative overflow-hidden pt-32 sm:pt-36">
      {/* top sky wash that grounds the headline */}
      <div className="vos-hero-glow pointer-events-none absolute inset-x-0 top-0 h-[620px]" />
      {/* faint corner clouds */}
      <div className="pointer-events-none absolute -left-32 top-24 h-72 w-[420px] rounded-full bg-[#dcf0ff]/60 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-64 h-72 w-[420px] rounded-full bg-[#e8f2ff]/60 blur-3xl" />

      <div className="relative flex flex-col items-center px-4 text-center">
        <Reveal>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#e2e6ec] bg-white/85 py-1.5 pl-3 pr-4 text-[13px] font-medium text-[#374151] shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#126FF6]" />
            </span>
            AI research agent for B2B sales teams
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h1 className="mt-6 text-[clamp(52px,8.5vw,100px)] font-bold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
            Know who to call.
            <br />
            <span className="bg-gradient-to-r from-[#126FF6] via-[#3d8bff] to-[#126FF6] bg-clip-text text-transparent">
              And exactly why.
            </span>
          </h1>
        </Reveal>

        <Reveal delay={0.16}>
          <p className="mx-auto mt-6 max-w-2xl text-[18px] leading-relaxed text-[#374151] sm:text-[20px]">
            Meridian takes your lead list, researches every prospect across
            public sources, and writes a one-page brief — every claim linked to
            where it came from — plus a draft first email that explains why
            you&rsquo;re reaching out.
          </p>
        </Reveal>

        <Reveal delay={0.22}>
          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <button
              onClick={() => {
                if (signedIn) return onNavigate("app");
                onNavigate("signup");
              }}
              className="vos-btn-blue inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full px-8 text-[16.5px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5"
            >
              <Target size={18} />
              {signedIn ? "Open workspace" : "Start free trial"}
              <ArrowRight size={17} className="opacity-90" />
            </button>
            <a
              href="#product"
              className="vos-shadow-soft inline-flex h-[52px] items-center gap-2 rounded-full bg-white px-7 text-[16.5px] font-medium text-[#0a0a0a] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_2px_4px_rgba(15,23,42,0.05),0_16px_36px_-12px_rgba(15,23,42,0.2)]"
            >
              See a sample brief
              <ArrowRight size={16} className="text-[#9aa0a6]" />
            </a>
          </div>
        </Reveal>

        {/* 3-step mini strip: answers "what does it do" in one glance */}
        <Reveal delay={0.28} className="mt-10 w-full">
          <div className="vos-shadow-soft mx-auto flex max-w-3xl flex-col items-stretch justify-center gap-2 rounded-[24px] border border-[#e9edf3] bg-white/85 px-4 py-3.5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-3 sm:px-6">
            {[
              { n: "1", label: "Paste your lead list" },
              { n: "2", label: "Meridian researches each prospect" },
              { n: "3", label: "Call with a source-backed brief" },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center justify-center gap-3">
                {i > 0 && (
                  <span className="hidden text-[15px] leading-none text-[#c3c9d1] sm:block">
                    →
                  </span>
                )}
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#126FF6] text-[11px] font-bold text-white">
                    {s.n}
                  </span>
                  <span className="text-[14px] font-medium text-[#111827]">
                    {s.label}
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-[#8a94a3]">
            <span>Free to start — no credit card</span>
            <span className="h-1 w-1 rounded-full bg-[#d3d8de]" />
            <span>Every claim linked to its source</span>
            <span className="h-1 w-1 rounded-full bg-[#d3d8de]" />
            <span>Cancel anytime</span>
          </p>
        </Reveal>

        <Reveal delay={0.34} className="mt-14 w-full">
          <BriefWindow />
        </Reveal>
      </div>
    </section>
  );
}
