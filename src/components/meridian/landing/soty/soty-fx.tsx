"use client";

/*
 * Meridian motion toolkit — small, dependency-free, reduced-motion aware:
 *   Reveal          — IntersectionObserver rise-in with stagger delay
 *   MaskReveal      — line-mask lift for section headings
 *   CountUp         — serif numerals count into place
 *   SpotlightCard   — a royal light follows the cursor across a card
 *   VelocitySkew    — the whole composition leans with scroll speed
 *   Magnetic        — pointer-attracted wrapper for CTAs
 *   Ticker          — infinite marquee row (hero strip / brand band)
 *   ScrollProgress  — a single royal hairline along the top edge
 *   RotatingCircle  — circular text around a center action
 *
 * The old 0→100 loader is gone — premium sites land on the page
 * instantly and let the composition announce itself.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Reveal                                                              */
/* ------------------------------------------------------------------ */

export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "span" | "p";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setSeen(true);
            io.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn("soty-rise", seen && "is-in", className)}
      style={{ "--soty-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* Magnetic — the element leans toward the cursor                      */
/* ------------------------------------------------------------------ */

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

  const onMove = useCallback(
    (e: React.MouseEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = e.clientX - (rect.left + rect.width / 2);
      const y = e.clientY - (rect.top + rect.height / 2);
      el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
    },
    [strength]
  );

  const onLeave = useCallback(() => {
    const el = ref.current;
    if (el) el.style.transform = "translate(0px, 0px)";
  }, []);

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={cn("inline-block transition-transform duration-300 ease-out will-change-transform", className)}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ticker — seamless marquee row                                       */
/* ------------------------------------------------------------------ */

export function Ticker({
  items,
  reverse = false,
  speed = 30,
  className,
  itemClassName,
  separator,
}: {
  items: string[];
  reverse?: boolean;
  speed?: number;
  className?: string;
  itemClassName?: string;
  separator?: ReactNode;
}) {
  const row = [...items, ...items];
  return (
    <div className={cn("overflow-hidden", className)}>
      <div
        className={cn("soty-ticker-track", reverse && "soty-ticker-reverse")}
        style={{ "--ticker-speed": `${speed}s` } as CSSProperties}
      >
        {row.map((item, i) => (
          <span key={i} className={cn("flex shrink-0 items-center whitespace-nowrap", itemClassName)}>
            {item}
            {separator}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ScrollProgress — one quiet royal hairline                           */
/* ------------------------------------------------------------------ */

export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      el.style.width = `${pct}%`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return <div ref={barRef} className="soty-progress" aria-hidden />;
}

/* ------------------------------------------------------------------ */
/* RotatingCircle — circular text around a center action               */
/* ------------------------------------------------------------------ */

export function RotatingCircle({
  text,
  children,
  className,
}: {
  text: string;
  children: ReactNode;
  className?: string;
}) {
  const chars = text.split("");
  const step = 360 / Math.max(chars.length, 1);
  return (
    <div className={cn("group relative inline-flex items-center justify-center", className)}>
      <div className="soty-spin-slow absolute inset-0" aria-hidden>
        {chars.map((ch, i) => (
          <span
            key={i}
            className="hud absolute left-1/2 top-1/2 text-[var(--soty-mut)]"
            style={{
              transform: `rotate(${i * step}deg) translateY(-52px)`,
              transformOrigin: "0 0",
              marginLeft: "-5px",
              marginTop: "-6px",
            }}
          >
            {ch}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* MaskReveal — section headings lift in through a line mask           */
/* ------------------------------------------------------------------ */

export function MaskReveal({
  lines,
  className,
  lineClassName,
  delay = 0,
  step = 110,
  as: Tag = "h2",
}: {
  lines: ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  step?: number;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div" | "span" | "figure" | "blockquote";
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setSeen(true);
            io.disconnect();
          }
        }
      },
      { threshold: 0.25, rootMargin: "0px 0px -6% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag ref={ref as never} className={className}>
      {lines.map((line, i) => (
        <span
          key={i}
          className={cn("soty-mask", seen && "is-in", lineClassName)}
          style={{ "--soty-delay": `${delay + i * step}ms` } as CSSProperties}
        >
          <span>{line}</span>
        </span>
      ))}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* CountUp — serif numerals count into place                           */
/* ------------------------------------------------------------------ */

export function CountUp({
  to,
  prefix = "",
  suffix = "",
  duration = 1400,
  className,
}: {
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const jump = requestAnimationFrame(() => setVal(to));
      return () => cancelAnimationFrame(jump);
    }
    let raf = 0;
    let started = false;
    const run = () => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
        setVal(Math.round(to * e));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !started) {
            started = true;
            run();
            io.disconnect();
          }
        }
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [to, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {val}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* SpotlightCard — a royal light follows the cursor across the card    */
/* ------------------------------------------------------------------ */

export function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = useCallback((e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--sx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--sy", `${e.clientY - rect.top}px`);
  }, []);

  return (
    <div ref={ref} onMouseMove={onMove} className={cn("soty-spot relative", className)}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* VelocitySkew — the composition leans subtly with scroll speed       */
/* ------------------------------------------------------------------ */

export function VelocitySkew({
  children,
  max = 0.5,
  className,
}: {
  children: ReactNode;
  max?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let lastY = window.scrollY;
    let vel = 0;
    let cur = 0;
    let applied = 0;

    const tick = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      /* 120px per frame ≈ a firm fling — normal scrolls stay whisper-quiet */
      const inst = Math.max(-1, Math.min(1, dy / 120));
      vel += (inst - vel) * 0.12;
      cur += (vel - cur) * 0.18;
      const skew = Math.max(-max, Math.min(max, cur * max));
      applied += (skew - applied) * 0.3;
      if (Math.abs(applied) > 0.008) {
        el.style.transform = `skewY(${applied.toFixed(3)}deg)`;
      } else if (el.style.transform) {
        el.style.transform = "";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [max]);

  return (
    <div
      ref={ref}
      className={cn("will-change-transform", className)}
      style={{ transformOrigin: "50% 100%" }}
    >
      {children}
    </div>
  );
}
