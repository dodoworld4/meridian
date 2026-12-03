"use client";

/*
 * Hero — cool editorial opening (SpaceFS-style): masked split-line headline
 * that rises exactly as the preloader curtain lifts, ghost-gray two-tone
 * display, dust-speckle atmosphere, and a floating "live signals" product
 * mock (pure CSS/JSX) with tilt, halo and float chips.
 */

import {
  ArrowRight,
  BadgeCheck,
  Gauge,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Magnetic, Parallax, SplitLines, Tilt, TypeTicker } from "./fx";
import { OrbitBadge, PRELOADER_EXIT_EVENT, PRELOADER_KEY } from "./premium";
import { btnPrimary } from "./sections";

type HeroNavigate = (v: "pricing" | "login" | "signup" | "app") => void;

const focusRingFallback =
  "outline-none focus-visible:ring-[3px] focus-visible:ring-mint/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bgbg rounded-full";

/* -------------------------------------------------------------------------- */
/*  Entrance helper — elements fade/slide in once the preloader hands over.   */
/* -------------------------------------------------------------------------- */

function enterClass(active: boolean, delayMs: number): {
  className: string;
  style: CSSProperties;
} {
  return {
    className: cn(
      "transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
      active ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0",
    ),
    style: { transitionDelay: active ? `${delayMs}ms` : "0ms" },
  };
}

/* -------------------------------------------------------------------------- */
/*  Floating chips around the product mock                                    */
/* -------------------------------------------------------------------------- */

function FloatChip({
  className,
  rotate,
  delay,
  icon: Icon,
  tone,
  title,
  sub,
}: {
  className?: string;
  rotate: string;
  delay: string;
  icon: LucideIcon;
  tone: "gold" | "amber";
  title: string;
  sub: string;
}) {
  return (
    <div className={cn("absolute z-20", className)} aria-hidden>
      <div
        className="float-chip flex items-center gap-2.5 rounded-xl border border-line2 bg-panel/95 px-3.5 py-2.5 shadow-[0_16px_44px_-18px_rgba(20,21,26,0.25)] backdrop-blur-md"
        style={{ "--chip-rotate": rotate, animationDelay: delay } as CSSProperties}
      >
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-full",
            tone === "gold" ? "bg-goldsoft text-gold" : "bg-limesoft text-[#5c7a1f]",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="whitespace-nowrap text-[12px] font-semibold text-ink">{title}</p>
          <p className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.16em] text-inkfaint">
            {sub}
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Live-signals mock — the product story in one panel                        */
/* -------------------------------------------------------------------------- */

const SIGNALS: Array<{ type: string; chip: string; text: string; time: string }> = [
  {
    type: "Funding",
    chip: "border-goldline/60 bg-goldsoft text-gold",
    text: "Northwind Analytics closed a $24M Series B",
    time: "2h",
  },
  {
    type: "Hiring",
    chip: "border-amber/30 bg-amber/10 text-amber",
    text: "Three GTM roles posted this week",
    time: "5h",
  },
  {
    type: "Expansion",
    chip: "border-[#a5c3b0]/60 bg-[#a5c3b0]/10 text-[#4f7a64]",
    text: "New Austin office listed on the careers page",
    time: "2d",
  },
  {
    type: "Stack",
    chip: "border-amber/40 bg-limesoft text-[#5c7a1f]",
    text: "Apollo added to the growth stack",
    time: "4d",
  },
];

const TICKER_LINES = [
  "New VP Sales appointed three weeks ago — new leaders rebuild their stack in the first 60 days.",
  "Just opened a Revenue Operations role — scaling outbound before the team arrives.",
  "Pricing page traffic spiked 3x this month — the replacement window is open.",
];

function HeroMock() {
  return (
    <div className="relative mx-auto mt-16 w-full max-w-[1040px] md:mt-24">
      {/* breathing halo behind the panel */}
      <div
        className="breathing-halo pointer-events-none absolute -inset-x-12 -top-16 bottom-6 -z-10 rounded-full"
        style={{
          background:
            "radial-gradient(58% 55% at 50% 42%, rgba(64,116,76,0.14), rgba(150,189,47,0.06) 55%, transparent 78%)",
        }}
        aria-hidden
      />

      {/* floating chips */}
      <FloatChip
        className="-top-8 left-2 hidden lg:flex"
        rotate="1.5deg"
        delay="0.4s"
        icon={Zap}
        tone="gold"
        title="Trigger-led"
        sub="email framework 1 / 6"
      />
      <FloatChip
        className="-top-9 right-8 hidden lg:flex"
        rotate="-1.2deg"
        delay="1.1s"
        icon={BadgeCheck}
        tone="gold"
        title="Email verified"
        sub="public web source"
      />
      <FloatChip
        className="-bottom-9 left-8 hidden lg:flex"
        rotate="-1.5deg"
        delay="0.8s"
        icon={TrendingUp}
        tone="amber"
        title="Series B budget window"
        sub="funding signal · 2h ago"
      />
      <FloatChip
        className="-bottom-7 right-12 hidden lg:flex"
        rotate="1deg"
        delay="1.6s"
        icon={Gauge}
        tone="gold"
        title="Intent score 92"
        sub="priority · call first"
      />

      <Parallax distance={20}>
        <Tilt max={4}>
          <div className="paper relative overflow-hidden rounded-3xl shadow-[0_70px_140px_-60px_rgba(20,21,26,0.35)]">
            <span className="scanline" aria-hidden />

            {/* chrome bar */}
            <div className="relative flex items-center justify-between gap-4 border-b border-line bg-bg2/70 px-5 py-3">
              <div className="hidden items-center gap-2 sm:flex" aria-hidden>
                <span className="size-2.5 rounded-full bg-ink/15" />
                <span className="size-2.5 rounded-full bg-ink/15" />
                <span className="size-2.5 rounded-full bg-ink/15" />
              </div>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="pulse-dot size-1.5 rounded-full bg-gold" aria-hidden />
                <span className="truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">
                  Meridian — live signals
                </span>
                <span className="hidden font-mono text-[9px] uppercase tracking-[0.18em] text-inkfaint lg:inline">
                  Campaign · sample data
                </span>
              </div>
              <span className="shrink-0 rounded-full border border-mint/40 bg-mintsoft px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-mintink">
                Live
              </span>
            </div>

            {/* body */}
            <div className="grid md:grid-cols-[300px_1fr] md:divide-x md:divide-line">
              {/* signal feed */}
              <div className="border-b border-line bg-bg2/50 p-5 md:border-b-0">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-inkfaint">
                  Buying signals
                </p>
                <ul className="mt-4 flex flex-col">
                  {SIGNALS.map((s) => (
                    <li
                      key={s.type}
                      className="flex items-start gap-3 border-b border-line py-3 last:border-b-0"
                    >
                      <span
                        className={cn(
                          "mt-0.5 shrink-0 rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em]",
                          s.chip,
                        )}
                      >
                        {s.type}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] leading-snug text-inkmuted">{s.text}</p>
                        <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-inkfaint">
                          {s.time} ago
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.16em] text-mintink">
                  <span className="pulse-dot size-1.5 rounded-full bg-mint" aria-hidden />
                  Feed live · tied to your product
                </p>
              </div>

              {/* intent pane */}
              <div className="flex flex-col gap-3.5 bg-panel p-5">
                {/* draft card */}
                <div className="rounded-2xl border border-line bg-bgbg/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-inkfaint">
                      Draft · trigger-led framework
                    </p>
                    <span className="shrink-0 rounded-full border border-goldline/60 bg-goldsoft px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-gold">
                      1 / 6
                    </span>
                  </div>
                  <p className="mt-3 text-[12px] text-inkfaint">
                    To: Sarah Chen — VP Sales, Northwind Analytics
                  </p>
                  <p className="mt-1 text-[13px] font-semibold text-ink">
                    Re: the Series B and the four GTM hires
                  </p>
                  <p className="mt-2.5 min-h-[54px] text-[12.5px] leading-relaxed text-inkmuted">
                    Hi Sarah — congrats on the{" "}
                    <span className="rounded-[3px] bg-goldsoft px-1 text-gold2">$24M Series B</span>
                    . Onboarding{" "}
                    <span className="rounded-[3px] bg-goldsoft px-1 text-gold2">
                      four GTM hires
                    </span>{" "}
                    in a quarter usually breaks research before ramp is done — every rep should
                    start the day with a researched call list.
                  </p>
                  <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 font-mono text-[8.5px] uppercase tracking-[0.16em] text-gold">
                    Human approval required before sending
                  </p>
                </div>

                {/* why call now */}
                <div className="rounded-xl border border-goldline/50 bg-goldsoft/70 px-3.5 py-2.5">
                  <p className="font-mono text-[8px] font-semibold uppercase tracking-[0.2em] text-gold">
                    Why call now
                  </p>
                  <p className="mt-1 min-h-[40px] text-[12.5px] leading-relaxed text-inkmuted">
                    <TypeTicker lines={TICKER_LINES} />
                  </p>
                </div>

                {/* lead row */}
                <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-goldline/50 bg-goldsoft font-mono text-[10.5px] font-semibold text-gold2">
                    SC
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      Sarah Chen · VP Sales, Northwind Analytics
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[8.5px] uppercase tracking-[0.12em] text-inkfaint">
                      <BadgeCheck className="size-3 shrink-0 text-gold" aria-hidden />
                      s.chen@northwind.io · found on northwind.io/team
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-goldline/60 bg-goldsoft px-2 py-1 font-mono text-[10px] font-semibold text-gold">
                    92
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Tilt>
      </Parallax>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Hero                                                                      */
/* -------------------------------------------------------------------------- */

export function Hero({ onNavigate }: { onNavigate: HeroNavigate }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(PRELOADER_KEY) === "1";
    } catch {
      seen = false;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const activate = () => {
      if (!cancelled) setActive(true);
    };

    if (seen || reduced) {
      const t = window.setTimeout(activate, 160);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
      };
    }

    window.addEventListener(PRELOADER_EXIT_EVENT, activate, { once: true });
    const fallback = window.setTimeout(activate, 3200);
    return () => {
      cancelled = true;
      window.removeEventListener(PRELOADER_EXIT_EVENT, activate);
      window.clearTimeout(fallback);
    };
  }, []);

  const eyebrow = enterClass(active, 60);
  const sub = enterClass(active, 380);
  const ctas = enterClass(active, 520);
  const micro = enterClass(active, 640);
  const mock = enterClass(active, 700);

  return (
    <section className="relative overflow-hidden pb-24 pt-36 text-center md:pb-28 md:pt-44">
      {/* atmosphere */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="grid-bg absolute inset-0" />
        <div className="blob-mesh absolute left-1/2 top-[-260px] h-[640px] w-[940px] -translate-x-1/2 rounded-full opacity-50" />
        {/* SpaceFS-style dust speckle fields */}
        <div className="dust-field dust-warm absolute right-[4%] top-[90px] hidden h-[380px] w-[560px] md:block" />
        <div className="dust-field dust-cool absolute bottom-[220px] left-[2%] h-[300px] w-[420px]" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent to-bgbg" />
      </div>

      {/* rotating seal — desktop flourish */}
      <OrbitBadge className="right-[3%] top-[150px]" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col items-center px-6">
        {/* eyebrow */}
        <div className={eyebrow.className} style={eyebrow.style}>
          <span className="inline-flex items-center gap-2.5 rounded-full border border-line2 bg-panel/70 px-4 py-2 backdrop-blur">
            <span className="pulse-dot size-1.5 rounded-full bg-gold" aria-hidden />
            <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.24em] text-inkmuted">
              Intent-based outbound, on autopilot
            </span>
          </span>
        </div>

        {/* masked headline — nk.studio-style mint punctuation */}
        <h1
          className="mt-9 max-w-[1080px] text-[clamp(42px,6.4vw,76px)] font-semibold leading-[1.04] tracking-[-0.04em] text-ink"
          aria-label="Every lead researched. Every email worth opening."
        >
          <SplitLines
            active={active}
            baseDelay={140}
            stagger={150}
            lines={[
              <span key="a">Every lead researched<span className="dot-mint">.</span></span>,
              <span key="b">
                Every email{" "}
                <span className="text-ghost pe-[0.04em]">
                  worth opening<span className="dot-mint">.</span>
                </span>
              </span>,
            ]}
          />
        </h1>

        {/* subhead */}
        <p
          className={cn(
            "mt-7 max-w-[660px] text-pretty text-[16px] leading-relaxed text-inkmuted md:text-[18px]",
            sub.className,
          )}
          style={sub.style}
        >
          Describe your ideal customer in one sentence. Meridian builds the research plan, sources
          prospects whose emails are publicly visible on the web, and writes intent-based outreach
          specific enough to book meetings.
        </p>

        {/* CTAs */}
        <div
          className={cn(
            "mt-10 flex w-full flex-col items-center justify-center gap-4 sm:flex-row",
            ctas.className,
          )}
          style={ctas.style}
        >
          <Magnetic>
            <button
              type="button"
              onClick={() => onNavigate("signup")}
              className={cn(btnPrimary, "btn-sheen h-12 w-full rounded-full px-8 text-[15px] sm:w-auto")}
            >
              <ArrowRight className="size-4" aria-hidden />
              Start free
            </button>
          </Magnetic>
          <button
            type="button"
            onClick={() => onNavigate("pricing")}
            className={cn("link-nk h-12 px-2 text-[12.5px]", focusRingFallback)}
          >
            See pricing
            <ArrowRight className="nk-arrow size-4" aria-hidden />
          </button>
        </div>

        <p
          className={cn("mt-8 font-mono text-[9.5px] uppercase tracking-[0.22em] text-inkfaint", micro.className)}
          style={micro.style}
        >
          Free plan · no credit card · human approval on every email
        </p>

        {/* product mock */}
        <div className={cn("w-full max-w-[1040px]", mock.className)} style={mock.style}>
          <HeroMock />
        </div>
      </div>
    </section>
  );
}
