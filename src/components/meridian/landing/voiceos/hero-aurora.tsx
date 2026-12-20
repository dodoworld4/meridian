"use client";

import { useEffect, useRef } from "react";

/*
 * HeroAurora — a living sky for the illustrated Clay hero, in the spirit of
 * cemiar.webflow.io's animated hero backdrops. Soft colour fields drift on
 * their own orbits while the whole field leans toward the pointer, and a
 * warm glow tracks the cursor. Canvas 2D with additive blending.
 *
 * Behaviour:
 *  - fine pointer: fields parallax toward the cursor + cursor glow
 *  - touch / coarse pointer: ambient drift only
 *  - prefers-reduced-motion: one static frame, no loop, no listeners
 *  - hidden tab: the rAF loop pauses until the page is visible again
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

/* Palette matches the Clay landscape: azure sky, hill greens, lime, peach. */
const FIELDS: Field[] = [
  { rgb: "43,108,176", radius: 0.82, bx: 0.24, by: 0.3, ax: 90, ay: 60, sx: 0.00021, sy: 0.00029, depth: 0.055, alpha: 0.36 },
  { rgb: "105,169,111", radius: 0.66, bx: 0.79, by: 0.38, ax: 70, ay: 80, sx: 0.00017, sy: 0.00023, depth: 0.085, alpha: 0.28 },
  { rgb: "221,230,79", radius: 0.52, bx: 0.62, by: 0.14, ax: 60, ay: 50, sx: 0.00026, sy: 0.00019, depth: 0.06, alpha: 0.24 },
  { rgb: "245,158,76", radius: 0.46, bx: 0.38, by: 0.56, ax: 80, ay: 55, sx: 0.00015, sy: 0.00022, depth: 0.1, alpha: 0.24 },
  { rgb: "158,207,235", radius: 0.95, bx: 0.5, by: 0.42, ax: 55, ay: 65, sx: 0.00019, sy: 0.00015, depth: 0.03, alpha: 0.26 },
];

const REST = { x: 0.5, y: 0.4 };

export default function HeroAurora() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let w = 0;
    let h = 0;
    let raf = 0;

    /* Pointer target + eased position, normalised to the section (0..1). */
    const target = { ...REST };
    const pos = { ...REST };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const paint = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      /* drifting colour fields, each leaning toward the pointer by depth */
      for (const f of FIELDS) {
        const fx =
          f.bx * w + Math.sin(t * f.sx) * f.ax + (pos.x - 0.5) * f.depth * w;
        const fy =
          f.by * h + Math.cos(t * f.sy) * f.ay + (pos.y - 0.5) * f.depth * h;
        const pulse = 1 + Math.sin(t * 0.00042 + f.bx * 7) * 0.12;
        const r = f.radius * Math.min(w, h) * pulse;
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
        g.addColorStop(0, `rgba(${f.rgb},${f.alpha})`);
        g.addColorStop(1, `rgba(${f.rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(fx - r, fy - r, r * 2, r * 2);
      }

      /* warm glow that follows the cursor */
      const gx = pos.x * w;
      const gy = pos.y * h;
      const gr = Math.min(w, h) * 0.5;
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      glow.addColorStop(0, "rgba(255,244,208,0.34)");
      glow.addColorStop(0.32, "rgba(255,234,184,0.16)");
      glow.addColorStop(1, "rgba(255,234,184,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    };

    const frame = (t: number) => {
      pos.x += (target.x - pos.x) * 0.055;
      pos.y += (target.y - pos.y) * 0.055;
      paint(t);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf && !reduced) raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      target.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      target.y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    };

    const onLeave = () => {
      target.x = REST.x;
      target.y = REST.y;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    resize();

    if (reduced) {
      /* static wash, no loop and no pointer tracking */
      paint(0);
      const ro = new ResizeObserver(() => {
        resize();
        paint(0);
      });
      ro.observe(host);
      return () => ro.disconnect();
    }

    start();
    const ro = new ResizeObserver(() => {
      resize();
    });
    ro.observe(host);
    if (finePointer) {
      host.addEventListener("pointermove", onMove, { passive: true });
      host.addEventListener("pointerleave", onLeave);
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      ro.disconnect();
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
