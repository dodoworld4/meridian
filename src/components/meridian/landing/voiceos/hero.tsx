"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Flame,
  LayoutGrid,
  Mail,
  Pause,
  Target,
  Users,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { LogoMark, Reveal } from "./ui";

type NavTarget = "pricing" | "login" | "signup" | "app";

/* ---------------------------------- bits ---------------------------------- */

function SidebarRow({
  icon,
  label,
  active = false,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] ${
        active
          ? "bg-[#126FF6]/10 font-medium text-[#126FF6]"
          : "text-[#4b5563]"
      }`}
    >
      {icon}
      {label}
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  hot = false,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  hot?: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#eceef1] bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.14em] text-[#9aa0a6]">
        {label}
        <span className={hot ? "text-[#126FF6]" : "text-[#c3c9d1]"}>{icon}</span>
      </div>
      <div
        className={`mt-1.5 text-[26px] font-semibold leading-none ${
          hot ? "text-[#126FF6]" : "text-[#0a0a0a]"
        }`}
      >
        {value}
      </div>
      <div className="mt-1.5 text-[11px] text-[#9aa0a6]">{sub}</div>
    </div>
  );
}

const bars = [8, 12, 9, 16, 20, 24, 24];

function ProspectRow({
  name,
  role,
  company,
  hot = false,
}: {
  name: string;
  role: string;
  company: string;
  hot?: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-t border-[#f1f3f6] py-2.5 first:border-t-0">
      <div className="flex items-center gap-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[#eaf2ff] text-[10px] font-semibold text-[#126FF6]">
          {name
            .split(" ")
            .map((n) => n[0])
            .join("")}
        </span>
        <div>
          <div className="text-[12px] font-medium text-[#111827]">{name}</div>
          <div className="text-[10.5px] text-[#9aa0a6]">
            {role} · {company}
          </div>
        </div>
      </div>
      {hot && (
        <span className="rounded-full bg-[#126FF6]/10 px-2 py-0.5 text-[10px] font-medium text-[#126FF6]">
          Hot
        </span>
      )}
    </div>
  );
}

/* ------------------------- the dashboard mockup --------------------------- */

function DashboardMockup() {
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
          <div className="relative mx-auto w-full max-w-[980px] overflow-hidden rounded-t-2xl bg-[#fbfcfe] shadow-[0_24px_80px_-16px_rgba(15,23,42,0.4)]">
            {/* app topbar */}
            <div className="flex items-center justify-between border-b border-[#eceef1] bg-white px-4 py-2.5">
              <div className="flex items-center gap-3">
                <LogoMark size={20} />
                <span className="text-[13px] font-semibold text-[#111827]">
                  meridian
                </span>
                <span className="h-4 w-px bg-[#e5e7eb]" />
                <span className="text-[12px] text-[#6b7280]">
                  Sample workspace
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden items-center gap-1 sm:flex">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={`h-1 w-6 rounded-full ${
                        i === 0 ? "bg-[#126FF6]" : "bg-[#e2e6ec]"
                      }`}
                    />
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-[11px] font-medium text-[#374151]">
                  <Pause size={11} /> Pause
                </span>
              </div>
            </div>

            {/* body */}
            <div className="flex">
              {/* sidebar */}
              <div className="hidden w-44 shrink-0 border-r border-[#eceef1] bg-white p-3 sm:block">
                <SidebarRow
                  icon={<LayoutGrid size={14} />}
                  label="Overview"
                  active
                />
                <SidebarRow icon={<Users size={14} />} label="Prospects" />
                <SidebarRow icon={<Target size={14} />} label="Campaigns" />
                <SidebarRow icon={<Mail size={14} />} label="Email drafts" />
              </div>

              {/* main */}
              <div className="min-w-0 flex-1 p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[17px] font-semibold text-[#0a0a0a]">
                    Campaign overview
                  </h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#126FF6] px-3.5 py-1.5 text-[12px] font-medium text-white">
                    Find a prospect <ArrowRight size={12} />
                  </span>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  <StatCard
                    label="Campaigns"
                    value="2"
                    sub="running now"
                    icon={<Target size={13} />}
                  />
                  <StatCard
                    label="Prospects"
                    value="24"
                    sub="across all campaigns"
                    icon={<FileText size={13} />}
                  />
                  <StatCard
                    label="Researched"
                    value="18"
                    sub="AI briefs generated"
                    icon={<CheckCircle2 size={13} />}
                  />
                  <StatCard
                    label="Hot leads"
                    value="5"
                    sub="call these first"
                    icon={<Flame size={13} />}
                    hot
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                  {/* chart card */}
                  <div className="rounded-xl border border-[#eceef1] bg-white p-4">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-1.5 font-medium text-[#111827]">
                        <span className="grid h-5 w-5 place-items-center rounded bg-[#eaf2ff] text-[#126FF6]">
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                            <path
                              d="M1.5 10.5 5 6l2.5 2L10.5 3"
                              stroke="#126FF6"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        Leads added
                      </span>
                      <span className="text-[11px] text-[#9aa0a6]">
                        Last 7 days · 24
                      </span>
                    </div>
                    <div className="mt-3 flex h-20 items-end gap-2">
                      {bars.map((b, i) => (
                        <motion.div
                          key={i}
                          initial={{ height: 4 }}
                          whileInView={{ height: b * 3 }}
                          viewport={{ once: true }}
                          transition={{
                            duration: 0.7,
                            delay: 0.15 + i * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`flex-1 rounded-t-md ${
                            i === bars.length - 1
                              ? "bg-[#126FF6]"
                              : "bg-[#d7e5fb]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* prospects card */}
                  <div className="rounded-xl border border-[#eceef1] bg-white p-4">
                    <div className="text-[12px] font-medium text-[#111827]">
                      Top prospects
                    </div>
                    <div className="mt-1">
                      <ProspectRow
                        name="Sarah Whitfield"
                        role="VP Sales"
                        company="Northgate Software"
                        hot
                      />
                      <ProspectRow
                        name="Daniel Okafor"
                        role="Head of Revenue"
                        company="Brightmill"
                      />
                      <ProspectRow
                        name="Elena Kovacs"
                        role="Sales Director"
                        company="Harborline"
                        hot
                      />
                    </div>
                    <p className="mt-1 text-[9px] italic text-[#c3c9d1]">
                      Sample data for illustration
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* fade the window bottom into the page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-b from-transparent to-white" />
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
      {/* faint corner clouds */}
      <div className="pointer-events-none absolute -left-32 top-24 h-72 w-[420px] rounded-full bg-[#dcf0ff]/60 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-64 h-72 w-[420px] rounded-full bg-[#e8f2ff]/60 blur-3xl" />

      <div className="relative flex flex-col items-center px-4 text-center">
        <Reveal>
          <div className="flex items-center gap-2 text-[13px] text-[#6b7280]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2e6ec] bg-white px-2.5 py-1 text-[12px] font-medium text-[#374151]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#126FF6]" />
<<<<<<< HEAD
              AI prospect research
            </span>
            Source-backed briefs
=======
              Private beta
            </span>
            Free while in beta
>>>>>>> origin/main
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h1 className="mt-6 text-[clamp(52px,8.5vw,100px)] font-bold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
            Know who to call.
            <br />
            And why.
          </h1>
        </Reveal>

        <Reveal delay={0.16}>
          <div className="mt-9">
            <button
<<<<<<< HEAD
              onClick={() => {
                if (signedIn) return onNavigate("app");
                const panel = document.getElementById("live-research");
                panel?.querySelector("textarea")?.focus({ preventScroll: true });
                panel?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
              }}
              className="inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full bg-white px-7 text-[17px] font-medium text-[#0a0a0a] shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.06),0_10px_32px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.08),0_2px_4px_rgba(15,23,42,0.06),0_18px_44px_-8px_rgba(15,23,42,0.22)]"
            >
              <Target size={18} className="text-[#126FF6]" />
              {signedIn ? "Open workspace" : "Find 3 prospects free"}
=======
              onClick={() => onNavigate(signedIn ? "app" : "signup")}
              className="inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full bg-white px-7 text-[17px] font-medium text-[#0a0a0a] shadow-[0_0_0_1px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.06),0_10px_32px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(15,23,42,0.08),0_2px_4px_rgba(15,23,42,0.06),0_18px_44px_-8px_rgba(15,23,42,0.22)]"
            >
              <Target size={18} className="text-[#126FF6]" />
              Find 3 prospects free
>>>>>>> origin/main
            </button>
          </div>
        </Reveal>

        <Reveal delay={0.22}>
          <a
            href="#product"
            className="mt-4 block text-[15px] text-[#6b7280] underline-offset-4 transition-colors hover:text-[#0a0a0a] hover:underline"
          >
            Explore the demo
          </a>
        </Reveal>

        <Reveal delay={0.3} className="mt-16 w-full">
          <DashboardMockup />
        </Reveal>
      </div>
    </section>
  );
}
