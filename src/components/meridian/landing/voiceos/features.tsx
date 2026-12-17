"use client";

import { motion } from "framer-motion";
import {
  MousePointer2,
  Search,
  Building2,
  Coins,
  Zap,
  Layers,
  PenLine,
  FileSearch,
  Newspaper,
  UserPlus,
  Volume2,
  User,
  Briefcase,
} from "lucide-react";
import { QuotePill, Reveal, Eyebrow } from "./ui";

/* =================== section A: highlight + search demo ==================== */

function SearchDemoCard() {
  const results = [
    { name: "Sarah Whitfield", role: "VP Sales", co: "Northgate Software" },
    { name: "Daniel Okafor", role: "Head of Revenue", co: "Brightmill" },
    { name: "Elena Kovacs", role: "Sales Director", co: "Harborline" },
  ];
  return (
    <div className="relative vos-shadow-lift overflow-hidden rounded-[20px] bg-gradient-to-br from-[#0c1526] via-[#12203a] to-[#1a3050]">
      {/* faux menubar */}
      <div className="flex items-center justify-between px-4 py-2 text-[10px] text-white/50">
        <span className="font-medium text-white/70">meridian · search</span>
        <span className="hidden gap-3 sm:flex">
          <span>Campaigns</span>
          <span>Briefs</span>
          <span>Sources</span>
        </span>
      </div>

      <div className="px-4 pb-24 pt-6 sm:px-8 sm:pb-28">
        {/* query input */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mx-auto flex max-w-lg items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md"
        >
          <Search size={16} className="text-white/70" />
          <span className="text-[15px] text-white/90">
            Sales leaders at UK software companies
          </span>
          <span className="ml-auto h-4 w-px animate-pulse bg-[#7fb0f5]" />
        </motion.div>

        {/* result rows */}
        <div className="mx-auto mt-3 max-w-lg space-y-2">
          {results.map((r, i) => (
            <motion.div
              key={r.name}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.35 + i * 0.12 }}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/15 text-[10px] font-semibold text-white/90">
                  {r.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </span>
                <div>
                  <div className="text-[12.5px] font-medium text-white/95">
                    {r.name}
                  </div>
                  <div className="text-[10.5px] text-white/55">
                    {r.role} · {r.co}
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-[#126FF6]/40 px-2 py-0.5 text-[10px] font-medium text-[#bcd7ff]">
                3 sources
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      <QuotePill text="Sales leaders at UK software companies" />
    </div>
  );
}

export function SectionHighlight() {
  return (
    <section id="product" className="px-4 pb-8 pt-24 sm:pt-28">
      <div className="mx-auto max-w-5xl">
        <Reveal className="text-center">
          <h2 className="text-[clamp(38px,5.4vw,64px)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#101318]">
            Who do you want to{" "}
            <span className="relative inline-block px-1">
              <span className="absolute inset-x-0 inset-y-[12%] -rotate-1 rounded-md bg-[#cfe3ff]" />
              <span className="relative">reach</span>
              <MousePointer2
                size={26}
                className="absolute -right-5 -top-2 text-[#0a0a0a]"
                fill="#0a0a0a"
              />
            </span>
            ?
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-[19px] leading-relaxed text-[#6b7280]">
            Describe the buyer in plain words. Meridian turns it into a targeted
            search across public data — and shows the sources behind every name.
          </p>
        </Reveal>

        <Reveal delay={0.15} className="mx-auto mt-12 max-w-4xl">
          <SearchDemoCard />
        </Reveal>
      </div>
    </section>
  );
}

/* ============ section B: tinted panel, strikethrough + productivity ======== */

function IconTile({
  icon,
  className = "",
  delay = 0,
}: {
  icon: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.6 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay }}
      className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] border border-[#eef1f5] bg-white text-[#126FF6] shadow-[0_1px_2px_rgba(15,23,42,0.06),0_6px_16px_rgba(15,23,42,0.08)] ${className}`}
    >
      {icon}
    </motion.span>
  );
}

function ProductivityViz() {
  const barData = [
    { label: "Cold list", mult: "1×", h: 22 },
    { label: "Enriched list", mult: "3×", h: 48 },
    { label: "Meridian briefs", mult: "10×", h: 100, hero: true },
  ];
  return (
    <div className="relative">
      {/* arc of source tiles */}
      <div className="mb-8 flex items-end justify-center gap-3 sm:gap-4">
        <IconTile icon={<Building2 size={20} />} className="translate-y-6 -rotate-6" delay={0.05} />
        <IconTile icon={<Newspaper size={20} />} className="translate-y-3 -rotate-3" delay={0.12} />
        <IconTile icon={<UserPlus size={20} />} className="rotate-0" delay={0.19} />
        <IconTile icon={<FileSearch size={20} />} className="translate-y-3 rotate-3" delay={0.26} />
        <IconTile icon={<Coins size={20} />} className="translate-y-6 rotate-6" delay={0.33} />
      </div>

      {/* caption */}
      <p className="text-center text-[11px] font-medium uppercase tracking-[0.18em] text-[#9aa0a6]">
        Rep productivity
      </p>

      {/* bars */}
      <div className="mt-6 flex items-end justify-center gap-6 sm:gap-10">
        {barData.map((b, i) => (
          <div key={b.label} className="flex w-24 flex-col items-center sm:w-32">
            <motion.span
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 + i * 0.15, duration: 0.5 }}
              className={`mb-2 text-[26px] font-bold ${
                b.hero ? "text-[#0f2b52]" : "text-[#a8b8d8]"
              }`}
            >
              {b.mult}
            </motion.span>
            <motion.div
              initial={{ height: 8, opacity: 0.4 }}
              whileInView={{ height: b.h * 2.6, opacity: 1 }}
              viewport={{ once: true }}
              transition={{
                duration: 0.9,
                delay: 0.2 + i * 0.15,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={`w-full overflow-hidden rounded-t-2xl ${
                b.hero
                  ? "bg-gradient-to-b from-[#4a8fdd] to-[#126FF6] shadow-[0_18px_46px_-12px_rgba(18,111,246,0.55)]"
                  : "bg-gradient-to-b from-[#dbe7f8] to-[#c9d9ef]"
              }`}
            >
              {b.hero && (
                <span className="mt-4 grid w-full place-items-center text-[34px] font-black text-white/95">
                  m
                </span>
              )}
            </motion.div>
            <span
              className={`mt-3 text-[12px] ${
                b.hero ? "font-medium text-[#0f2b52]" : "text-[#8a97ad]"
              }`}
            >
              {b.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SectionCompare() {
  return (
    <section className="px-3 py-14 sm:px-4">
      <div className="vos-panel-sky mx-auto max-w-[1360px] rounded-[48px] px-6 py-20 sm:px-14 sm:py-24 lg:px-20">
        <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-2">
          <Reveal>
            <p className="text-[clamp(30px,4vw,46px)] font-normal leading-tight text-[#a8b2c2] line-through decoration-[3px]">
              Static lead lists
            </p>
            <h2 className="mt-2 text-[clamp(44px,6vw,76px)] font-extrabold leading-[1.02] tracking-[-0.03em] text-[#101318]">
              Living briefs
            </h2>
            <p className="mt-6 max-w-md text-[19px] leading-relaxed text-[#5f6b7c]">
              A list tells you who exists. A brief tells you who is worth
              calling today — with the funding round, the hiring spike or the
              leadership change that makes now the right time.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <ProductivityViz />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ====================== section C: chip cloud + text ====================== */

const chips = [
  { icon: <User size={16} />, label: "Find that VP", tint: "bg-[#eaf2ff] text-[#126FF6]", off: "ml-0" },
  { icon: <Coins size={16} />, label: "Check the funding", tint: "bg-[#fff3e0] text-[#c77c11]", off: "ml-12" },
  { icon: <Zap size={16} />, label: "Spot the trigger", tint: "bg-[#eafaff] text-[#0e8fb4]", off: "ml-4" },
  { icon: <Layers size={16} />, label: "Read the tech stack", tint: "bg-[#f0ecff] text-[#6d4fd0]", off: "ml-16" },
  { icon: <PenLine size={16} />, label: "Draft the opener", tint: "bg-[#e8f8ef] text-[#1e9e5a]", off: "ml-8" },
];

export function SectionChips() {
  return (
    <section className="px-4 py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
        <Reveal>
          <div className="vos-panel-chip relative rounded-[32px] p-8 shadow-[0_0_0_1px_rgba(15,23,42,0.04),0_20px_50px_-20px_rgba(15,23,42,0.18)] sm:p-10">
            <div className="space-y-4">
              {chips.map((c, i) => (
                <motion.div
                  key={c.label}
                  initial={{ opacity: 0, x: -18 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.09 }}
                  className={`flex ${c.off}`}
                >
                  <span className="inline-flex items-center gap-2.5 rounded-full border border-[#eef1f5] bg-white py-2.5 pl-3 pr-5 text-[15px] font-medium text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.05),0_8px_20px_rgba(15,23,42,0.08)]">
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full ${c.tint}`}
                    >
                      {c.icon}
                    </span>
                    {c.label}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.12}>
          <h2 className="text-[clamp(38px,5.2vw,62px)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#101318]">
            One question in.
            <br />
            One brief out.
          </h2>
          <p className="mt-5 max-w-lg text-[19px] leading-relaxed text-[#6b7280]">
            Ask for the buyer you need and Meridian assembles the page in
            seconds: the role, the region, the company — and the reason to call
            this week.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ================= section D: mirrored, signals demo card ================= */

const signals = [
  { icon: <Coins size={14} />, text: "$24M Series B — announced Tuesday", tag: "Funding" },
  { icon: <UserPlus size={14} />, text: "New CRO hired from a competitor", tag: "Leadership" },
  { icon: <Briefcase size={14} />, text: "27 open sales roles in London", tag: "Hiring" },
  { icon: <Newspaper size={14} />, text: "Expanding into enterprise retail", tag: "News" },
];

function SignalsCard() {
  return (
    <div className="relative vos-shadow-lift overflow-hidden rounded-[20px] bg-gradient-to-br from-[#0c1526] via-[#12203a] to-[#1a3050]">
      <div className="flex items-center justify-between px-4 py-2 text-[10px] text-white/50">
        <span className="font-medium text-white/70">meridian · signals</span>
        <Volume2 size={13} className="text-white/40" />
      </div>

      <div className="px-4 pb-24 pt-5 sm:px-7 sm:pb-28">
        <div className="mx-auto max-w-md space-y-2">
          {signals.map((s, i) => (
            <motion.div
              key={s.tag}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.25 + i * 0.12 }}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#126FF6]/30 text-[#bcd7ff]">
                {s.icon}
              </span>
              <span className="flex-1 text-[13px] text-white/90">{s.text}</span>
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-white/60">
                {s.tag}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      <QuotePill text="What changed at Northgate this quarter?" />
    </div>
  );
}

export function SectionSignals() {
  return (
    <section className="px-4 py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
        <Reveal className="order-2 lg:order-1">
          <h2 className="text-[clamp(38px,5.2vw,62px)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#101318]">
            Stop digging through tabs.
          </h2>
          <p className="mt-5 max-w-lg text-[19px] leading-relaxed text-[#6b7280]">
            You know the account matters — you just don&rsquo;t know what&rsquo;s
            new. Ask, and Meridian pulls the last quarter of buying signals into
            one checkable view.
          </p>
          <div className="mt-7">
            <Eyebrow>Every signal links to its source</Eyebrow>
          </div>
        </Reveal>

        <Reveal delay={0.15} className="order-1 lg:order-2">
          <SignalsCard />
        </Reveal>
      </div>
    </section>
  );
}
