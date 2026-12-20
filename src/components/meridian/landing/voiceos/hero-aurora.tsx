"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/*
 * HeroAurora — cemiar.webflow.io-style living hero backdrop.
 *
 * Cemiar scrubs a pre-rendered fluid-gradient image sequence with the
 * cursor. We recreate that feel live on canvas: large saturated colour
 * fields drift on organic orbits, the whole field visibly leans toward
 * the pointer, and a bright warm glow chases the cursor. Motion is
 * obvious at rest and unmistakable on mouse move.
 *
 * Behaviour:
 *  - fine pointer: fields parallax toward the cursor + cursor glow +
 *    velocity-driven swirl
 *  - touch, narrow screens and reduced motion: static CSS glow
 *  - offscreen or hidden tab: pause the animation
 */

type Field = {
  rgb: string;
  radius: number; // fraction of min(w, h)
  bx: number; // base x, fraction of width
  by: number; // base y, fraction of height
  ax: number; // orbit amplitude x (px)
  ay: number; // orbit amplitude y (px)
  sx: number; // orbit speed x (rad/ms)
  sy: number; // orbit speed y (rad/ms)
  depth: number; // parallax factor toward the pointer
  alpha: number;
};

/* Saturated palette on the pastel sky: azure, violet, lime, peach, cyan. */
const FIELDS: Field[] = [
  { rgb: "18,111,246", radius: 1.05, bx: 0.22, by: 0.3, ax: 110, ay: 70, sx: 0.00021, sy: 0.00029, depth: 0.14, alpha: 0.5 },
  { rgb: "124,92,246", radius: 0.85, bx: 0.78, by: 0.34, ax: 85, ay: 95, sx: 0.00017, sy: 0.00023, depth: 0.18, alpha: 0.42 },
  { rgb: "221,230,79", radius: 0.7, bx: 0.6, by: 0.12, ax: 75, ay: 60, sx: 0.00026, sy: 0.00019, depth: 0.13, alpha: 0.4 },
  { rgb: "245,138,76", radius: 0.62, bx: 0.4, by: 0.58, ax: 95, ay: 65, sx: 0.00015, sy: 0.00022, depth: 0.2, alpha: 0.42 },
  { rgb: "64,196,226", radius: 1.15, bx: 0.5, by: 0.44, ax: 65, ay: 75, sx: 0.00019, sy: 0.00015, depth: 0.08, alpha: 0.38 },
];

const REST = { x: 0.5, y: 0.38 };
const MEDIA = "(min-width: 768px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const INTERVAL = 1000 / 30;

function subscribe(onChange: () => void) {
  const query = window.matchMedia(MEDIA);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function HeroAurora() {
  const animated = useSyncExternalStore(subscribe, () => window.matchMedia(MEDIA).matches, () => false);
  return (
    <div aria-hidden="true" className="vos-aurora pointer-events-none absolute inset-0">
      {animated && <AuroraCanvas />}
    </div>
  );
}

function AuroraCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    let inView = false;
    let lastPaint = -Infinity;

    /* Pointer target + eased position, normalised to the section (0..1). */
    const target = { ...REST };
    const pos = { ...REST };
    /* pointer velocity magnitude (0..1), drives the swirl boost */
    let energy = 0;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      // The soft gradients can use a small backing store at any device pixel ratio.
      const scale = Math.min(1, 1000 / w, 850 / h);
      const width = Math.ceil(w * scale);
      const height = Math.ceil(h * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const paint = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "screen";

      /* swirl: when the cursor moves fast, fields surge and stretch */
      const surge = 1 + energy * 0.9;

      /* large colour fields, each leaning toward the pointer by depth */
      for (const f of FIELDS) {
        const fx =
          f.bx * w +
          Math.sin(t * f.sx) * f.ax * surge +
          Math.sin(t * f.sy * 1.7 + f.bx * 9) * f.ax * 0.35 +
          (pos.x - 0.5) * f.depth * w * 2.2;
        const fy =
          f.by * h +
          Math.cos(t * f.sy) * f.ay * surge +
          Math.cos(t * f.sx * 1.6 + f.by * 7) * f.ay * 0.35 +
          (pos.y - 0.5) * f.depth * h * 2.2;
        const pulse = 1 + Math.sin(t * 0.00042 + f.bx * 7) * 0.14;
        const r = f.radius * Math.min(w, h) * pulse;

        /* wide soft body */
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
        g.addColorStop(0, `rgba(${f.rgb},${f.alpha})`);
        g.addColorStop(0.55, `rgba(${f.rgb},${f.alpha * 0.42})`);
        g.addColorStop(1, `rgba(${f.rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(fx - r, fy - r, r * 2, r * 2);

        /* intense core so the colour clearly reads */
        const core = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 0.42);
        core.addColorStop(0, `rgba(${f.rgb},${Math.min(0.85, f.alpha + 0.22)})`);
        core.addColorStop(1, `rgba(${f.rgb},0)`);
        ctx.fillStyle = core;
        ctx.fillRect(fx - r * 0.42, fy - r * 0.42, r * 0.84, r * 0.84);
      }

      /* bright warm glow that follows the cursor */
      const gx = pos.x * w;
      const gy = pos.y * h;
      const gr = Math.min(w, h) * (0.52 + energy * 0.25);
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      glow.addColorStop(0, "rgba(255,246,214,0.6)");
      glow.addColorStop(0.3, "rgba(255,236,190,0.28)");
      glow.addColorStop(1, "rgba(255,236,190,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);

      /* energy decays so the swirl settles after the cursor stops */
      energy *= 0.94;
    };

    const frame = (t: number) => {
      if (t - lastPaint >= INTERVAL - 1) {
        pos.x += (target.x - pos.x) * 0.14;
        pos.y += (target.y - pos.y) * 0.14;
        paint(t);
        lastPaint = t;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && inView && !document.hidden) {
        resize();
        lastPaint = -Infinity;
        raf = requestAnimationFrame(frame);
      }
    };

    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    let lastX = 0;
    let lastY = 0;
    let lastT = 0;

    const onMove = (event: PointerEvent) => {
      if (!raf) return;
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      const now = performance.now();
      if (lastT) {
        const dx = nx - lastX;
        const dy = ny - lastY;
        const dt = Math.max(8, now - lastT);
        /* 0..1 pointer speed, clamped */
        energy = Math.min(1, energy + Math.hypot(dx, dy) / dt * 2.4);
      }
      lastX = nx;
      lastY = ny;
      lastT = now;
      target.x = nx;
      target.y = ny;
    };

    const onLeave = () => {
      target.x = REST.x;
      target.y = REST.y;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    });
    visibility.observe(host);
    const ro = new ResizeObserver(() => {
      if (inView) resize();
    });
    ro.observe(host);
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      ro.disconnect();
      visibility.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
