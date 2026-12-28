"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  FileText,
  Flame,
  Link2,
  Loader2,
  Lock,
  Mail,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { LogoMark } from "./ui";

/*
 * HeroDemo — a scripted, looping "product video" built from markup.
 * It plays a real research run inside a mock of the actual workspace:
 * select leads → run research → sources stream in → fit scores land →
 * brief with evidence → draft email typed out. Mirrors the Apollo-style
 * app shell so what visitors see in the hero is what they log into.
 */

type Scene = 0 | 1 | 2 | 3 | 4;

const DURATIONS: Record<Scene, number> = {
  0: 2100,
  1: 1100,
  2: 4200,
  3: 4300,
  4: 3900,
};
const LOOP_MS = (Object.values(DURATIONS) as number[]).reduce((a, b) => a + b, 0);

const LEADS = [
  { name: "Sarah Whitfield", role: "VP Sales", company: "Northgate Software", init: "SW", score: 92, hot: true },
  { name: "Daniel Okafor", role: "Head of Revenue", company: "Beacon Analytics", init: "DO", score: 78, hot: false },
  { name: "Elena Kovacs", role: "Sales Director", company: "Vantage Health", init: "EK", score: 64, hot: false },
];

const ACTIVITY_LINES = [
  { t: "0:01", text: "Run started · 3 leads selected" },
  { t: "0:14", text: "northgate.co/careers — 12 open SDR roles found" },
  { t: "0:41", text: "News — Northgate raised $24M Series B" },
  { t: "1:03", text: "LinkedIn — VP posted about rep ramp-up" },
  { t: "1:26", text: "Cross-checking signals against your ICP" },
];

const EMAIL_LINE =
  "Hi Sarah — saw Northgate is hiring 12 SDRs while ramping across three offices. How is onboarding holding up at that size?";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

export default function HeroDemo() {
  const reduced = usePrefersReducedMotion();
  const [sceneState, setScene] = useState<Scene>(0);
  const [loop, setLoop] = useState(0);
  // Static, fully-completed state for reduced-motion visitors.
  const scene: Scene = reduced ? 3 : sceneState;

  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => {
      if (sceneState === 4) {
        setScene(0);
        setLoop((l) => l + 1);
      } else {
        setScene((s) => (s + 1) as Scene);
      }
    }, DURATIONS[sceneState]);
    return () => clearTimeout(t);
  }, [sceneState, reduced]);

  // Typewriter for the draft email
  const [typedState, setTypedState] = useState({ key: "", text: "" });
  const typeKey = `${loop}-${sceneState}`;
  useEffect(() => {
    if (reduced || sceneState !== 4) return;
    let i = 0;
    const iv = setInterval(() => {
      i += 2;
      setTypedState({ key: typeKey, text: EMAIL_LINE.slice(0, i) });
      if (i >= EMAIL_LINE.length) clearInterval(iv);
    }, 26);
    return () => clearInterval(iv);
  }, [typeKey, sceneState, reduced]);
  const typed = reduced ? EMAIL_LINE : typedState.key === typeKey ? typedState.text : "";

  const researching = scene >= 2;
  const scored = scene >= 3;
  const showBrief = scene >= 3;
  const showDraft = scene >= 4;

  return (
    <div className="relative mx-auto w-[min(1180px,96vw)]">
      <div className="vos-shadow-window overflow-hidden rounded-t-[22px]">
        {/* macOS-style chrome */}
        <div className="flex h-11 items-center gap-4 border-b border-black/5 bg-[#0b0d12] px-4">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          </div>
          <div className="mx-auto flex items-center gap-2 rounded-md bg-white/[0.07] px-3 py-1">
            <Lock size={10} className="text-white/40" />
            <span className="font-mono text-[10.5px] text-white/60">
              app.meridian.dev/campaigns/q4-expansion
            </span>
          </div>
          <span className="hidden rounded-full bg-white/[0.07] px-2.5 py-1 font-mono text-[10px] text-white/60 sm:block">
            ● REC · sample run
          </span>
        </div>

        {/* stage */}
        <div className="relative overflow-hidden bg-[#f7f8fa] text-left">
          {/* app topbar */}
          <div className="flex items-center justify-between border-b border-[#e8ecf1] bg-white px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-3">
              <LogoMark size={18} />
              <span className="text-[12.5px] font-semibold text-[#101828]">Meridian</span>
              <span className="hidden h-3.5 w-px bg-[#e4e9f0] sm:block" />
              <span className="hidden text-[11.5px] text-[#667085] sm:block">
                Campaigns / Q4 expansion
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-[#e4e9f0] bg-white px-2.5 py-1 font-mono text-[10px] text-[#667085] sm:flex">
                <Flame size={10} className="text-[#126FF6]" />
                17 / 20 briefs
              </span>
              <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#eaf3ff] text-[9.5px] font-semibold text-[#126FF6]">
                AC
              </span>
            </div>
          </div>

          <div className="flex min-h-[392px]">
            {/* ------------------------------ table ------------------------------ */}
            <div className="min-w-0 flex-1 border-r border-[#e8ecf1] bg-white">
              {/* toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8ecf1] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md border border-[#126FF6]/30 bg-[#eaf3ff] px-2 py-1 text-[10.5px] font-medium text-[#126FF6]">
                    3 of 12 selected
                  </span>
                  {["Function: Sales", "Hiring signal", "Series B"].map((chip) => (
                    <span
                      key={chip}
                      className="hidden rounded-md border border-[#e4e9f0] bg-white px-2 py-1 text-[10.5px] text-[#667085] md:inline-block"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
                {/* the button the cursor clicks */}
                <motion.span
                  animate={scene === 1 ? { scale: [1, 0.94, 1] } : { scale: 1 }}
                  transition={scene === 1 ? { delay: 0.75, duration: 0.3 } : {}}
                  className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#126FF6] px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-[0_1px_2px_rgba(13,71,160,0.35)]"
                >
                  <TrendingUp size={12} />
                  Research 3 leads
                  {scene === 1 && (
                    <motion.span
                      key={`${loop}-ripple`}
                      initial={{ opacity: 0.6, scale: 1 }}
                      animate={{ opacity: 0, scale: 2.1 }}
                      transition={{ delay: 0.85, duration: 0.55, ease: "easeOut" }}
                      className="absolute inset-0 rounded-lg border-2 border-[#126FF6]"
                    />
                  )}
                </motion.span>
              </div>

              {/* header row */}
              <div className="grid grid-cols-[24px_minmax(0,2.2fr)_minmax(0,1.4fr)_70px_92px] items-center gap-2 border-b border-[#f0f3f7] bg-[#fafbfc] px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#98a2b3]">
                <span className="h-3 w-3 rounded-[4px] border border-[#126FF6] bg-[#126FF6]">
                  <Check size={9} className="mt-[1.5px] text-white" />
                </span>
                <span>Name &amp; role</span>
                <span>Company</span>
                <span>Fit</span>
                <span>Status</span>
              </div>

              {/* lead rows */}
              {LEADS.map((lead, i) => {
                const rowState = scene >= 3 ? "done" : researching ? "busy" : "idle";
                const rowDelay = i * 0.35;
                return (
                  <div
                    key={lead.name}
                    className="grid grid-cols-[24px_minmax(0,2.2fr)_minmax(0,1.4fr)_70px_92px] items-center gap-2 border-b border-[#f0f3f7] px-3 py-2.5 transition-colors"
                    style={{ background: i === 0 && rowState !== "idle" ? "#fafcff" : undefined }}
                  >
                    <span className="h-3 w-3 rounded-[4px] border border-[#126FF6] bg-[#126FF6]">
                      <Check size={9} className="mt-[1.5px] text-white" />
                    </span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#eef2f6] text-[9px] font-semibold text-[#475467]">
                        {lead.init}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold text-[#101828]">
                          {lead.name}
                        </span>
                        <span className="block truncate text-[10.5px] text-[#667085]">{lead.role}</span>
                      </span>
                    </span>
                    <span className="truncate text-[11.5px] text-[#475467]">{lead.company}</span>

                    {/* fit score */}
                    <span className="flex items-center">
                      {scored ? (
                        <motion.span
                          key={`${loop}-score-${i}`}
                          initial={{ opacity: 0, scale: 0.5 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: rowDelay, duration: 0.35, type: "spring", bounce: 0.45 }}
                          className={`inline-flex h-5 items-center rounded-full px-1.5 font-mono text-[10px] font-semibold ${
                            lead.score >= 85
                              ? "bg-[#eaf3ff] text-[#126FF6]"
                              : lead.score >= 65
                                ? "bg-[#f2f4f7] text-[#475467]"
                                : "bg-[#f2f4f7] text-[#98a2b3]"
                          }`}
                        >
                          {lead.score}
                        </motion.span>
                      ) : rowState === "busy" ? (
                        <Loader2 size={12} className="animate-spin text-[#126FF6]" />
                      ) : (
                        <span className="font-mono text-[11px] text-[#d0d5dd]">—</span>
                      )}
                    </span>

                    {/* status */}
                    <span>
                      {rowState === "done" ? (
                        <motion.span
                          key={`${loop}-status-${i}`}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: rowDelay + 0.1 }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#e7f6ee] px-2 py-0.5 text-[9.5px] font-semibold text-[#067647]"
                        >
                          <CheckCircle2 size={9} /> Ready
                        </motion.span>
                      ) : rowState === "busy" ? (
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-[#126FF6]">
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="absolute h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
                            <span className="relative h-1.5 w-1.5 rounded-full bg-[#126FF6]" />
                          </span>
                          Researching
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#f2f4f7] px-2 py-0.5 text-[9.5px] font-medium text-[#98a2b3]">
                          Not researched
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}

              {/* progress strip during research */}
              {researching && !scored && (
                <div className="space-y-2 px-3 py-3" key={`${loop}-progress`}>
                  {[
                    { w: 100, d: 2.6 },
                    { w: 82, d: 3.2 },
                    { w: 55, d: 3.9 },
                  ].map((p, i) => (
                    <div key={i}>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#eef2f6]">
                        <motion.div
                          initial={{ width: "0%" }}
                          animate={{ width: `${p.w}%` }}
                          transition={{ duration: p.d, ease: "easeInOut" }}
                          className="h-full rounded-full bg-[#126FF6]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* footer count */}
              <div className="flex items-center justify-between px-3 py-2 text-[10px] text-[#98a2b3]">
                <span>1–3 of 12 leads</span>
                <span className="font-mono">updated just now</span>
              </div>
            </div>

            {/* --------------------------- right rail --------------------------- */}
            <div className="relative hidden w-[300px] flex-none flex-col gap-2.5 bg-[#f9fafb] p-3 md:flex lg:w-[340px]">
              {/* agent status header */}
              <div className="flex items-center justify-between rounded-lg border border-[#e8ecf1] bg-white px-3 py-2">
                <span className="flex items-center gap-2 text-[11px] font-semibold text-[#101828]">
                  <span className="relative flex h-2 w-2">
                    {scene >= 2 && scene < 3 ? (
                      <span className="absolute h-full w-full animate-ping rounded-full bg-[#126FF6] opacity-60" />
                    ) : null}
                    <span
                      className={`relative h-2 w-2 rounded-full ${
                        scene >= 3 ? "bg-[#12b76a]" : scene >= 2 ? "bg-[#126FF6]" : "bg-[#98a2b3]"
                      }`}
                    />
                  </span>
                  Research agent
                </span>
                <span className="font-mono text-[9.5px] text-[#98a2b3]">
                  {scene >= 3 ? "done" : scene >= 2 ? "running" : "idle"}
                </span>
              </div>

              {/* activity log */}
              {scene < 3 && (
                <div className="flex-1 rounded-lg border border-[#e8ecf1] bg-white p-3">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#98a2b3]">
                    Activity
                  </p>
                  {scene === 0 || scene === 1 ? (
                    <p className="mt-3 text-[11px] leading-relaxed text-[#667085]">
                      Select leads, then run research. The agent reads public sources and writes
                      briefs with evidence.
                    </p>
                  ) : (
                    <div key={`${loop}-log`} className="mt-2.5 space-y-2">
                      {ACTIVITY_LINES.map((line, i) => (
                        <motion.div
                          key={line.text}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.3 + i * 0.55, duration: 0.3 }}
                          className="flex items-start gap-2"
                        >
                          <span className="mt-1 h-1.5 w-1.5 flex-none rounded-full bg-[#126FF6]/70" />
                          <span className="min-w-0">
                            <span className="font-mono text-[9px] text-[#98a2b3]">{line.t}</span>
                            <span className="block text-[10.5px] leading-snug text-[#475467]">
                              {line.text}
                            </span>
                          </span>
                        </motion.div>
                      ))}
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.3 + ACTIVITY_LINES.length * 0.55 }}
                        className="flex items-center gap-1.5 text-[10px] text-[#126FF6]"
                      >
                        <Loader2 size={10} className="animate-spin" /> reading sources…
                      </motion.div>
                    </div>
                  )}
                </div>
              )}

              {/* brief card */}
              {showBrief && (
                <motion.div
                  key={`${loop}-brief`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex-1 rounded-lg border border-[#126FF6]/25 bg-white p-3 shadow-[0_8px_24px_-12px_rgba(18,111,246,0.35)]"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#126FF6]">
                      Brief · Sarah Whitfield
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf3ff] px-1.5 py-0.5 text-[9px] font-semibold text-[#126FF6]">
                      <Flame size={8} /> Fit 92
                    </span>
                  </div>
                  <p className="mt-2 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#98a2b3]">
                    Why this person
                  </p>
                  <div className="mt-1.5 space-y-1.5">
                    {[
                      "Sales team grew 9 → 14 reps in two quarters",
                      "Owns enablement across 3 offices",
                    ].map((b, i) => (
                      <motion.p
                        key={b}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.35 + i * 0.3 }}
                        className="flex items-start gap-1.5 text-[10.5px] leading-snug text-[#344054]"
                      >
                        <CheckCircle2 size={10} className="mt-0.5 flex-none text-[#12b76a]" />
                        {b}
                      </motion.p>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {["Careers page", "Funding", "LinkedIn", "Blog"].map((s, i) => (
                      <motion.span
                        key={s}
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.9 + i * 0.18 }}
                        className="inline-flex items-center gap-1 rounded-full border border-[#e4e9f0] bg-[#f9fafb] px-1.5 py-0.5 text-[8.5px] font-medium text-[#667085]"
                      >
                        <Link2 size={7} className="text-[#126FF6]" />
                        {s}
                      </motion.span>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* draft email card */}
              {showDraft && (
                <motion.div
                  key={`${loop}-draft`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="rounded-lg border border-[#e8ecf1] bg-white p-3"
                >
                  <p className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#126FF6]">
                    <Mail size={10} /> Draft first email
                  </p>
                  <p className="mt-2 min-h-[42px] text-[10.5px] leading-snug text-[#344054]">
                    {typed}
                    {typed.length < EMAIL_LINE.length && (
                      <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-[#126FF6] align-middle" />
                    )}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[9px] font-medium text-[#12b76a]">
                      <ShieldCheck size={9} /> Nothing sends without you
                    </span>
                    <span className="rounded-md bg-[#126FF6] px-2 py-1 text-[9.5px] font-semibold text-white">
                      Review draft
                    </span>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* animated cursor */}
      {!reduced && (
        <motion.div
          className="pointer-events-none absolute z-20 hidden sm:block"
          initial={{ left: "64%", top: "62%", opacity: 0 }}
          animate={{
            left: scene >= 1 && scene < 3 ? "80%" : "64%",
            top: scene >= 1 && scene < 3 ? "15.5%" : "62%",
            opacity: scene >= 1 && scene < 3 ? 1 : 0,
          }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 3l14 7.5-6.2 1.5L9 18.5 5 3z"
              fill="#0b0d12"
              stroke="#fff"
              strokeWidth="1.4"
            />
          </svg>
        </motion.div>
      )}

      {/* floating proof chips */}
      {!reduced && (
        <motion.div
          animate={{ y: [0, -7, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -right-2 top-40 hidden items-center gap-2.5 rounded-2xl border border-[#e8ecf1] bg-white/95 px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_18px_44px_-12px_rgba(16,24,40,0.3)] backdrop-blur lg:flex"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#eaf3ff] text-[#126FF6]">
            <FileText size={15} />
          </span>
          <div>
            <div className="text-[12px] font-semibold text-[#101828]">Brief ready in 3 min</div>
            <div className="text-[10.5px] text-[#98a2b3]">7 public sources read per lead</div>
          </div>
        </motion.div>
      )}
      {!reduced && (
        <motion.div
          animate={{ y: [0, 7, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute -left-3 bottom-28 hidden items-center gap-2.5 rounded-2xl border border-[#e8ecf1] bg-white/95 px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.06),0_18px_44px_-12px_rgba(16,24,40,0.3)] backdrop-blur lg:flex"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e7f6ee] text-[#12b76a]">
            <Search size={15} />
          </span>
          <div>
            <div className="text-[12px] font-semibold text-[#101828]">0 emails sent automatically</div>
            <div className="text-[10.5px] text-[#98a2b3]">You review before any outreach</div>
          </div>
        </motion.div>
      )}

      {/* video-style loop progress */}
      {!reduced && (
        <div className="mt-3 flex items-center gap-3 px-1">
          <span className="font-mono text-[10px] text-[#98a2b3]">live loop</span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#eef2f6]">
            <motion.div
              key={loop}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: LOOP_MS / 1000, ease: "linear" }}
              className="h-full w-full origin-left rounded-full bg-[#126FF6]"
            />
          </div>
          <span className="font-mono text-[10px] text-[#98a2b3]">
            {(LOOP_MS / 1000).toFixed(0)}s
          </span>
        </div>
      )}

      {/* fade the window bottom into the page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-8 h-20 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
}
