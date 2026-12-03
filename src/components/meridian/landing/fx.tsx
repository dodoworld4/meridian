"use client";

/*
 * fx — motion & surface primitives for the Meridian design system.
 * Cool porcelain ground, deep forest accent, ink hairlines.
 * Every effect is decorative and reduced-motion safe (see globals.css guards).
 */

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/* ========================================================================== */
/*  ScrollProgress — 2px evergreen hairline pinned to the top of the page.    */
/*  Writes the --progress CSS var consumed by .scroll-progress.               */
/* ========================================================================== */

export function ScrollProgress({ className }: { className?: string }) {
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      doc.style.setProperty("--progress", ratio.toFixed(4));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return <div aria-hidden className={cn("scroll-progress", className)} />;
}

/* ========================================================================== */
/*  Shared rise observer — one IntersectionObserver for every .rise / .in     */
/*  target on the page. Adds the `.in` class once the element enters the      */
/*  viewport; CSS (globals.css) does the actual animating.                    */
/* ========================================================================== */

let sharedRiseObserver: IntersectionObserver | null = null;

function getRiseObserver(): IntersectionObserver {
  if (!sharedRiseObserver) {
    sharedRiseObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in");
          sharedRiseObserver?.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.01 },
    );
  }
  return sharedRiseObserver;
}

export function useRise<T extends HTMLElement = HTMLDivElement>(enabled = true) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const io = getRiseObserver();
    io.observe(el);
    return () => io.unobserve(el);
  }, [enabled]);
  return ref;
}

/* ========================================================================== */
/*  Rise — scroll-triggered reveal wrapper (`.rise` → `.in`).                 */
/*  delay: stagger in ms via --rise-delay. sweep: clip-path wipe instead.     */
/* ========================================================================== */

export function Rise({
  children,
  className,
  delay = 0,
  sweep = false,
}: {
  children: ReactNode;
  className?: string;
  /** stagger in milliseconds (consumed by --rise-delay) */
  delay?: number;
  /** use the .sweep clip-path wipe instead of the .rise translate */
  sweep?: boolean;
}) {
  const ref = useRise<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cn(sweep ? "sweep" : "rise", className)}
      style={{ "--rise-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

/* ========================================================================== */
/*  SplitLines — masked split-line reveals (`.mask-line` > `.mask-line-inner`). */
/*  Manual mode (active boolean) for hero-after-preloader timing; auto mode   */
/*  (active undefined) reveals when scrolled into view via the rise observer. */
/* ========================================================================== */

export function SplitLines({
  lines,
  className,
  lineClassName,
  active,
  baseDelay = 0,
  stagger = 130,
}: {
  lines: ReactNode[];
  className?: string;
  lineClassName?: string;
  /** true → reveal now · false → stay hidden · undefined → reveal on scroll */
  active?: boolean;
  /** delay before the first line, ms */
  baseDelay?: number;
  /** per-line stagger, ms */
  stagger?: number;
}) {
  const manual = active !== undefined;
  const ref = useRise<HTMLSpanElement>(!manual);
  return (
    <span ref={ref} className={cn("block", manual && active ? "in" : null, className)}>
      {lines.map((line, i) => (
        <span key={i} className="mask-line">
          <span
            className={cn("mask-line-inner", lineClassName)}
            style={{ "--line-delay": `${baseDelay + i * stagger}ms` } as CSSProperties}
          >
            {line}
          </span>
        </span>
      ))}
    </span>
  );
}

/* ========================================================================== */
/*  Tilt — subtle 3D tilt driven by pointer position (.tilt-card CSS vars).   */
/* ========================================================================== */

export function Tilt({
  children,
  max = 6,
  className,
}: {
  children: ReactNode;
  /** max rotation in degrees */
  max?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const py = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty("--tilt-x", `${(-py * max).toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${(px * max).toFixed(2)}deg`);
    };
    const onLeave = () => {
      el.style.setProperty("--tilt-x", "0deg");
      el.style.setProperty("--tilt-y", "0deg");
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [max]);

  return (
    <div ref={ref} className={cn("tilt-card", className)}>
      {children}
    </div>
  );
}

/* ========================================================================== */
/*  CountUp — number counts up when scrolled into view.                       */
/*  Supports decimals, thousands grouping and the .count-settle settle flash. */
/* ========================================================================== */

function formatCount(v: number, decimals: number, group: boolean): string {
  const fixed = v.toFixed(decimals);
  return group
    ? Number(fixed).toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : fixed;
}

export function CountUp({
  to,
  decimals = 0,
  group = false,
  prefix = "",
  suffix = "",
  duration = 1.9,
  className,
}: {
  to: number;
  decimals?: number;
  group?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const numRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [settled, setSettled] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const wrap = wrapRef.current;
    const node = numRef.current;
    if (!wrap || !node) return;

    if (reduced) {
      node.textContent = formatCount(to, decimals, group);
      return;
    }

    let controls: ReturnType<typeof animate> | null = null;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        controls = animate(0, to, {
          duration,
          ease: [0.16, 1, 0.3, 1],
          onUpdate: (v) => {
            node.textContent = formatCount(v, decimals, group);
          },
          onComplete: () => setSettled(true),
        });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(wrap);
    return () => {
      io.disconnect();
      controls?.stop();
    };
  }, [to, decimals, group, duration, reduced]);

  return (
    <span
      ref={wrapRef}
      className={cn("tabular-nums", settled && !reduced && "count-settle", className)}
    >
      {prefix}
      <span ref={numRef}>{formatCount(reduced ? to : 0, decimals, group)}</span>
      {suffix}
    </span>
  );
}

/* ========================================================================== */
/*  Aurora — drifting glow blobs (forest / lime washes on porcelain).        */
/* ========================================================================== */

export function Aurora({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      <div
        className="aurora aurora-a absolute -left-[12%] top-[-18%] h-[520px] w-[680px] opacity-70"
        style={{
          background:
            "radial-gradient(closest-side, rgba(64,116,76,0.16), rgba(64,116,76,0.05) 55%, transparent 75%)",
        }}
      />
      <div
        className="aurora aurora-b absolute right-[-14%] top-[-6%] h-[560px] w-[620px] opacity-60"
        style={{
          background:
            "radial-gradient(closest-side, rgba(150,189,47,0.10), rgba(150,189,47,0.04) 55%, transparent 75%)",
        }}
      />
      <div
        className="aurora aurora-c absolute bottom-[-30%] left-1/3 h-[520px] w-[720px] opacity-50"
        style={{
          background:
            "radial-gradient(closest-side, rgba(165,195,176,0.12), transparent 72%)",
        }}
      />
    </div>
  );
}

/* ========================================================================== */
/*  ParticleField — interactive constellation canvas (forest dust).          */
/*  Reacts to the cursor; static single frame under reduced motion.           */
/* ========================================================================== */

export function ParticleField({
  className,
  density = 15000,
  maxNodes = 110,
  linkDist = 120,
}: {
  className?: string;
  /** px² of canvas area per particle — lower = denser */
  density?: number;
  maxNodes?: number;
  linkDist?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let running = true;
    let w = 0;
    let h = 0;
    const mouse = { x: -9999, y: -9999 };

    type P = { x: number; y: number; vx: number; vy: number; r: number; kind: 0 | 1 | 2 };
    let pts: P[] = [];

    const nodeFill = (p: P): string =>
      p.kind === 0
        ? "rgba(30, 53, 36, 0.5)"
        : p.kind === 1
          ? "rgba(150, 189, 47, 0.6)"
          : "rgba(165, 195, 176, 0.65)";

    const seed = () => {
      const count = Math.min(maxNodes, Math.max(24, Math.floor((w * h) / density)));
      pts = Array.from({ length: count }, () => {
        const roll = Math.random();
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.22,
          vy: (Math.random() - 0.5) * 0.22,
          r: Math.random() * 1.3 + 0.5,
          kind: roll < 0.72 ? 0 : roll < 0.86 ? 1 : 2,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < linkDist) {
            const alpha = (1 - d / linkDist) * 0.18;
            ctx.strokeStyle = `rgba(30, 53, 36, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const p of pts) {
        ctx.fillStyle = nodeFill(p);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = () => {
      if (!running) return;
      for (const p of pts) {
        p.x += p.vx;
        p.y += p.vy;
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const md = Math.hypot(dx, dy);
        if (md < 130 && md > 0.01) {
          const f = ((130 - md) / 130) * 0.35;
          p.x += (dx / md) * f;
          p.y += (dy / md) * f;
        }
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;
      }
      drawFrame();
      raf = requestAnimationFrame(step);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    resize();
    if (reduced) {
      running = false;
      drawFrame();
    } else {
      raf = requestAnimationFrame(step);
    }

    const onVisibility = () => {
      running = !document.hidden && !reduced;
      if (running) raf = requestAnimationFrame(step);
      else cancelAnimationFrame(raf);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [density, maxNodes, linkDist]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none", className)} />;
}

/* ========================================================================== */
/*  Magnetic — element gravitates toward the cursor                           */
/* ========================================================================== */

export function Magnetic({
  children,
  strength = 0.32,
  className,
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 200, damping: 15, mass: 0.4 });
  const y = useSpring(my, { stiffness: 200, damping: 15, mass: 0.4 });

  return (
    <motion.div
      ref={ref}
      className={cn("inline-block", className)}
      style={reduced ? undefined : { x, y }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType === "touch") return;
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        mx.set((e.clientX - (r.left + r.width / 2)) * strength);
        my.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/* ========================================================================== */
/*  SpotlightCard — card with a cursor-following evergreen inner glow         */
/* ========================================================================== */

export function SpotlightCard({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={cn("spotlight-card", className)}
      style={style}
    >
      {children}
    </div>
  );
}

/* ========================================================================== */
/*  BorderBeam — forest/lime light pulse traveling a card's border ring.     */
/*  Masked to a 1.5px ring so it works on any background (light or dark).     */
/* ========================================================================== */

export function BorderBeam({
  className,
  reverse = false,
  duration = 7,
}: {
  className?: string;
  reverse?: boolean;
  duration?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
        className,
      )}
    >
      <motion.div
        className="absolute inset-0"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, transparent 236deg, rgba(30,53,36,0) 262deg, rgba(30,53,36,0.9) 294deg, rgba(150,189,47,0.95) 322deg, transparent 350deg)",
          padding: "1.5px",
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          maskComposite: "exclude",
        } as CSSProperties}
        animate={{ rotate: reverse ? -360 : 360 }}
        transition={{ duration, ease: "linear", repeat: Infinity }}
      />
    </div>
  );
}

/* ========================================================================== */
/*  Parallax — vertical float linked to scroll                                */
/* ========================================================================== */

export function Parallax({
  children,
  distance = 60,
  className,
}: {
  children: ReactNode;
  distance?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  const smooth = useSpring(y, { stiffness: 90, damping: 22, mass: 0.4 });
  return (
    <div ref={ref} className={cn("relative", className)}>
      <motion.div style={reduced ? undefined : { y: smooth }}>{children}</motion.div>
    </div>
  );
}

/* ========================================================================== */
/*  TypeTicker — typewriter cycling through lines                             */
/* ========================================================================== */

export function TypeTicker({
  lines,
  className,
  typeMs = 26,
  holdMs = 2200,
}: {
  lines: string[];
  className?: string;
  typeMs?: number;
  holdMs?: number;
}) {
  const reduced = useReducedMotion();
  const [text, setText] = useState(reduced ? lines[0] : "");
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let t: ReturnType<typeof setTimeout>;
    const full = lines[idx % lines.length];
    let i = 0;
    const tick = () => {
      i += 1;
      setText(full.slice(0, i));
      if (i < full.length) {
        t = setTimeout(tick, typeMs);
      } else {
        t = setTimeout(() => {
          setIdx((v) => v + 1);
        }, holdMs);
      }
    };
    t = setTimeout(tick, 350);
    return () => clearTimeout(t);
  }, [idx, lines, reduced, typeMs, holdMs]);

  return (
    <span className={className}>
      {text}
      <span className="caret text-gold" aria-hidden>
        ▍
      </span>
    </span>
  );
}
