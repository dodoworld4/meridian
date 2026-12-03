"use client";

/*
 * Premium flourishes — porcelain curtain preloader with an ink counter,
 * lagging custom cursor, kinetic typography band, rotating badge, decode-on-load
 * text, and the giant footer wordmark.
 * Every effect is decorative, aria-hidden or annotated, and fully
 * disabled for reduced-motion / coarse pointers.
 */

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ========================================================================== */
/*  Preloader plumbing — the hero listens for the exit moment so its masked   */
/*  headline rises exactly as the porcelain curtain lifts.                    */
/* ========================================================================== */

export const PRELOADER_KEY = "meridian.intro.v2";
export const PRELOADER_EXIT_EVENT = "meridian:preloader-exit";

/* ========================================================================== */
/*  Preloader — porcelain curtain: logo, counting percentage, split reveal.   */
/*  Shows once per browser session; skipped entirely for reduced motion.      */
/* ========================================================================== */

export function Preloader() {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<"hidden" | "counting" | "exiting" | "done">("hidden");
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(PRELOADER_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;

    let raf = 0;
    let exitTimer = 0;
    const start = performance.now();
    const DURATION = 1150;

    const begin = () => {
      setPhase("counting");
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION);
        // ease-out so the counter decelerates into 100
        const eased = 1 - Math.pow(1 - t, 3);
        setCount(Math.round(eased * 100));
        if (t < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          try {
            window.sessionStorage.setItem(PRELOADER_KEY, "1");
          } catch {
            /* private mode */
          }
          setPhase("exiting");
          window.dispatchEvent(new Event(PRELOADER_EXIT_EVENT));
          exitTimer = window.setTimeout(() => setPhase("done"), 950);
        }
      };
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(begin);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(exitTimer);
    };
  }, [reduced]);

  if (reduced || phase === "hidden" || phase === "done") return null;

  const exiting = phase === "exiting";

  return (
    <div
      className="fixed inset-0 z-[120]"
      role="status"
      aria-label="Loading Meridian"
    >
      {/* split porcelain curtains */}
      <div
        aria-hidden
        className={cn(
          "preloader-panel absolute inset-x-0 top-0 h-[50.5%] border-b border-line bg-bgbg",
          exiting && "preloader-exit-top",
        )}
      />
      <div
        aria-hidden
        className={cn(
          "preloader-panel absolute inset-x-0 bottom-0 h-[50.5%] origin-bottom bg-bgbg",
          exiting && "preloader-exit-bottom",
        )}
      />

      {/* content layer */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center gap-8 transition-opacity duration-300",
          exiting ? "opacity-0" : "opacity-100",
        )}
      >
        <svg
          width="44"
          height="44"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--gold)"
          strokeWidth="1.2"
          className="logo-orbit opacity-90"
        >
          <circle cx="12" cy="12" r="8.6" />
          <ellipse cx="12" cy="12" rx="3.6" ry="8.6" opacity="0.7" />
          <path d="M3.4 12h17.2" opacity="0.7" />
        </svg>
        <div className="flex items-end gap-3">
          <span className="preloader-count font-sans text-[72px] font-semibold leading-none text-ink md:text-[96px]">
            {count}
          </span>
          <span className="mb-3 font-mono text-[10px] uppercase tracking-[0.3em] text-gold">
            %
          </span>
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-inkfaint">
          Calibrating the intent engine
        </p>
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  CursorGlow — native cursor stays; an ink dot + lagging evergreen ring     */
/*  follow it. Ring grows over interactive elements. Fine pointers only.      */
/* ========================================================================== */

const CURSOR_GROW_SELECTOR =
  "a, button, [role='button'], input, textarea, select, label, [data-cursor-grow]";

export function CursorGlow() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // coarse pointers and reduced-motion users keep the native cursor —
    // CSS media queries also keep the divs hidden in those cases.
    if (!fine || reduced) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let rx = x;
    let ry = y;
    let raf = 0;
    let visible = false;

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
        rx = x;
        ry = y;
      }
    };

    const loop = () => {
      // dot snaps, ring lerps behind — the signature trail
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(loop);
    };

    const onOver = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const interactive = !!target?.closest?.(CURSOR_GROW_SELECTOR);
      ring.dataset.hover = interactive ? "true" : "false";
    };

    const onLeaveDoc = () => {
      visible = false;
      dot.style.opacity = "0";
      ring.style.opacity = "0";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeaveDoc);
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeaveDoc);
    };
  }, []);

  return (
    <>
      <div ref={ringRef} className="cursor-ring opacity-0" aria-hidden />
      <div ref={dotRef} className="cursor-dot opacity-0" aria-hidden />
    </>
  );
}

/* ========================================================================== */
/*  KineticMarquee — huge typography band, two rows drifting in opposite      */
/*  directions. Row A: solid ink sans. Row B: outlined sans uppercase.        */
/*  Pure decoration: aria-hidden, reduced-motion safe.                        */
/* ========================================================================== */

function Diamond({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={cn("size-[0.32em] shrink-0", className)} aria-hidden>
      <path d="M5 0L10 5L5 10L0 5Z" fill="currentColor" />
    </svg>
  );
}

function MarqueeRow({
  items,
  trackClass,
  wordClass,
}: {
  items: string[];
  trackClass: string;
  wordClass: string;
}) {
  return (
    <div className="kinetic-mask overflow-hidden">
      <div className={cn("flex w-max items-center gap-[0.9em] pr-[0.9em]", trackClass)}>
        {[0, 1].map((dup) => (
          <div key={dup} className="flex items-center gap-[0.9em]" aria-hidden={dup === 1}>
            {items.map((word, i) => (
              <span key={`${word}-${i}`} className="flex items-center gap-[0.9em]">
                <span className={cn("whitespace-nowrap leading-none", wordClass)}>{word}</span>
                <Diamond className="text-gold/60" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function KineticMarquee({
  rowA,
  rowB,
  className,
}: {
  rowA: string[];
  rowB: string[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative select-none overflow-hidden border-y border-line bg-bg2/50 py-10 md:py-14",
        className,
      )}
      role="presentation"
      aria-hidden
    >
      <span
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_100%_at_50%_50%,rgba(30,53,36,0.05),transparent_75%)]"
        aria-hidden
      />
      <div className="relative flex flex-col gap-5 md:gap-7">
        <MarqueeRow
          items={rowA}
          trackClass="kinetic-track"
          wordClass="font-sans font-semibold text-ink text-[clamp(40px,7vw,104px)] tracking-[-0.03em]"
        />
        <MarqueeRow
          items={rowB}
          trackClass="kinetic-track-rev"
          wordClass="text-outline font-sans font-semibold uppercase text-[clamp(28px,5vw,72px)] tracking-[0.08em]"
        />
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  OrbitBadge — rotating circular seal. Decorative, desktop+.                */
/* ========================================================================== */

export function OrbitBadge({ className }: { className?: string }) {
  return (
    <div
      className={cn("pointer-events-none absolute hidden xl:block", className)}
      aria-hidden
    >
      <div className="relative flex size-36 items-center justify-center">
        <svg
          viewBox="0 0 120 120"
          className="orbit-badge-text absolute inset-0 size-full opacity-80"
        >
          <defs>
            <path
              id="orbit-badge-circle"
              d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0"
            />
          </defs>
          <text
            fill="rgba(20, 21, 26, 0.42)"
            style={{
              fontSize: "9.2px",
              fontFamily: "var(--font-plex-mono), ui-monospace, monospace",
              letterSpacing: "2.6px",
              textTransform: "uppercase",
            }}
          >
            <textPath href="#orbit-badge-circle">
              Turn your ICP into booked meetings · Meridian ·
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-[22px] rounded-full border border-goldline/40 bg-goldsoft/60 backdrop-blur-sm" />
        <svg
          width="30"
          height="30"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--gold)"
          strokeWidth="1.3"
          className="relative glow-pulse"
        >
          <circle cx="12" cy="12" r="8.6" />
          <ellipse cx="12" cy="12" rx="3.6" ry="8.6" />
          <path d="M3.4 12h17.2" />
        </svg>
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  ScrambleText — decodes from random glyphs into the real copy on mount.    */
/* ========================================================================== */

const GLYPHS = "01<>/*+#$%&@!?;:=~";

export function ScrambleText({
  text,
  className,
  delay = 350,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const [out, setOut] = useState(reduced ? text : "");
  const [settled, setSettled] = useState(reduced);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let timer = 0;
    const start = performance.now() + delay;
    const DURATION = 900;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION));
      const revealCount = Math.floor(t * text.length);
      let next = "";
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (i < revealCount || ch === " ") {
          next += ch;
        } else {
          next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setOut(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setOut(text);
        setSettled(true);
      }
    };
    timer = window.setTimeout(() => {
      raf = requestAnimationFrame(tick);
    }, Math.max(0, delay));
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [text, delay, reduced]);

  return (
    <span className={className} aria-label={text}>
      <span aria-hidden className="tabular-nums">
        {out || "‎"}
      </span>
      {!settled ? <span className="scramble-caret" aria-hidden /> : null}
    </span>
  );
}

/* ========================================================================== */
/*  GiantWordmark — the oversized outlined brand line. `tone` selects the     */
/*  stroke tuned for light (ink) or dark evergreen (porcelain) sections.      */
/* ========================================================================== */

export function GiantWordmark({
  text = "MERIDIAN",
  tone = "ever",
}: {
  text?: string;
  tone?: "ink" | "ever";
}) {
  return (
    <div className="relative overflow-hidden" aria-hidden>
      <motion.p
        initial={{ opacity: 0, y: 44 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        style={
          tone === "ever"
            ? { WebkitTextStroke: "1.2px rgba(240, 246, 234, 0.24)" }
            : undefined
        }
        className={cn(
          "wordmark whitespace-nowrap text-center font-sans text-[clamp(64px,15.5vw,224px)] font-bold leading-[0.9] tracking-[-0.02em]",
          tone === "ever" ? "text-outline-ever" : "text-outline",
        )}
      >
        {text}
      </motion.p>
      <motion.span
        initial={{ opacity: 0, scaleX: 0.4 }}
        whileInView={{ opacity: 1, scaleX: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ delay: 0.25, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className="holo-line absolute inset-x-10 -bottom-3 origin-center md:-bottom-4"
      />
    </div>
  );
}

/* ========================================================================== */
/*  HoloDivider — slim animated hairline between major sections               */
/* ========================================================================== */

export function HoloDivider({ className }: { className?: string }) {
  return <div className={cn("holo-line relative mx-auto max-w-[1180px] px-6", className)} aria-hidden />;
}
