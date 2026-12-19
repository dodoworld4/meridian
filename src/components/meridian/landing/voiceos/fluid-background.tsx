"use client";

/**
 * FluidBackground — a cursor-reactive liquid aurora behind the hero.
 *
 * A field of soft blue blobs drifts slowly through the hero sky. The
 * cursor pushes them aside like a hand through water and carries its
 * own easing glow, so the page keeps responding as you move.
 *
 * Implementation notes:
 * - Rendered on a half-resolution canvas: soft gradients survive the
 *   downscale, and frames stay cheap even on large screens.
 * - Pauses when the hero scrolls out of view, when the tab is hidden,
 *   and renders a single static frame under prefers-reduced-motion.
 * - Pointer tracking is window-level but gated to the hero bounds, so
 *   scrolling past the hero never disturbs it.
 */

import { useEffect, useRef } from "react";

type Blob = {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  phase: number;
  speed: number;
  amp: number;
};

const PALETTE = [
  { c: "18, 111, 246", a: 0.32 }, // Meridian blue
  { c: "62, 139, 255", a: 0.28 }, // bright azure
  { c: "122, 182, 255", a: 0.36 }, // light sky
  { c: "14, 165, 233", a: 0.22 }, // cyan hint
  { c: "99, 102, 241", a: 0.18 }, // indigo whisper
  { c: "165, 216, 255", a: 0.4 }, // pale filler
] as const;

const BLOB_DEFS = [
  { hx: 0.1, hy: 0.2, s: 1.0, pi: 0 },
  { hx: 0.3, hy: 0.08, s: 0.85, pi: 2 },
  { hx: 0.52, hy: 0.3, s: 0.95, pi: 1 },
  { hx: 0.74, hy: 0.1, s: 0.9, pi: 2 },
  { hx: 0.92, hy: 0.34, s: 0.8, pi: 4 },
  { hx: 0.06, hy: 0.66, s: 0.85, pi: 5 },
  { hx: 0.5, hy: 0.78, s: 1.05, pi: 0 },
  { hx: 0.95, hy: 0.7, s: 0.75, pi: 3 },
] as const;

export default function FluidBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    let w = 0;
    let h = 0;
    let blobs: Blob[] = [];
    let raf = 0;
    let last = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let inView = true;
    let onScroll: (() => void) | null = null;

    // Pointer state, in window (client) coordinates.
    let px = -9999;
    let py = -9999;
    let prevPx = -9999;
    let prevPy = -9999;
    let inside = false;
    let seenPointer = false;
    let lastMove = -1e9;
    let stir = 0; // 0..1, eased pointer speed — fast swipes stir more
    // Eased cursor glow, in canvas-local coordinates.
    let gx = -9999;
    let gy = -9999;
    let glowA = 0;
    let rect = canvas.getBoundingClientRect();

    const anchorOf = (b: Blob, t: number) => ({
      ax: b.hx * w + Math.sin(t * b.speed + b.phase) * b.amp,
      ay: b.hy * h + Math.cos(t * b.speed * 0.83 + b.phase * 1.7) * b.amp * 0.8,
    });

    const makeBlobs = () => {
      const base = Math.min(w, h);
      const scale = Math.min(Math.max(w / 1280, 0.72), 1.3);
      blobs = BLOB_DEFS.map((d, i) => {
        const p = PALETTE[d.pi];
        const b: Blob = {
          hx: d.hx,
          hy: d.hy,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r: Math.min(Math.max(base * 0.34 * d.s, 170), 460),
          color: p.c,
          alpha: p.a,
          phase: ((i * 97.13) % (Math.PI * 2)) + 0.6,
          speed: 0.1 + ((i * 37) % 10) / 90,
          amp: (58 + ((i * 53) % 5) * 14) * scale,
        };
        const a = anchorOf(b, 0);
        b.x = a.ax;
        b.y = a.ay;
        return b;
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      w = parent.clientWidth;
      h = parent.clientHeight;
      if (w === 0 || h === 0) return;
      // Half resolution: soft radial gradients read identically after
      // upscale and the fill cost drops 4x.
      canvas.width = Math.max(1, Math.round(w * 0.5));
      canvas.height = Math.max(1, Math.round(h * 0.5));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      rect = canvas.getBoundingClientRect();
      makeBlobs();
    };

    const drawBlob = (b: Blob) => {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(${b.color},${b.alpha})`);
      g.addColorStop(0.55, `rgba(${b.color},${(b.alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, `rgba(${b.color},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    };

    const fadeRect = (g: CanvasGradient) => {
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    };

    // Melt the fluid into the page at every edge so it never shows a seam.
    const edgeFade = () => {
      ctx.globalCompositeOperation = "destination-out";
      let g = ctx.createLinearGradient(0, h * 0.66, 0, h);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,1)");
      fadeRect(g);
      g = ctx.createLinearGradient(0, 0, 0, h * 0.1);
      g.addColorStop(0, "rgba(0,0,0,0.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      fadeRect(g);
      let gh = ctx.createLinearGradient(0, 0, w * 0.06, 0);
      gh.addColorStop(0, "rgba(0,0,0,0.7)");
      gh.addColorStop(1, "rgba(0,0,0,0)");
      fadeRect(gh);
      gh = ctx.createLinearGradient(w, 0, w * 0.94, 0);
      gh.addColorStop(0, "rgba(0,0,0,0.7)");
      gh.addColorStop(1, "rgba(0,0,0,0)");
      fadeRect(gh);
      ctx.globalCompositeOperation = "source-over";
    };

    const drawCursorGlow = () => {
      if (glowA <= 0.01 || gx < -900) return;
      const r = Math.min(Math.max(w * 0.15, 130), 210);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      g.addColorStop(0, `rgba(18, 111, 246, ${(glowA * 0.5).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(62, 139, 255, ${(glowA * 0.22).toFixed(3)})`);
      g.addColorStop(1, "rgba(62, 139, 255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    };

    const tick = (now: number) => {
      raf = 0;
      if (reduced.matches || document.hidden || !inView) return;

      const dtN = Math.min(Math.max((last ? now - last : 16.7) / 16.7, 0.25), 3);
      last = now;
      const t = now / 1000;

      // Pointer velocity → stir intensity (fast swipes move more liquid).
      if (prevPx > -9000 && px > -9000) {
        const sp = Math.hypot(px - prevPx, py - prevPy) / dtN;
        stir += (Math.min(sp / 34, 1) - stir) * 0.14 * dtN;
      }
      prevPx = px;
      prevPy = py;

      // Cursor glow eases after the pointer and fades when it goes idle.
      const glowTarget = inside && now - lastMove < 1900 ? 0.34 : 0;
      glowA += (glowTarget - glowA) * 0.08 * dtN;
      const lx = px - rect.left;
      const ly = py - rect.top;
      if (seenPointer) {
        gx += (lx - gx) * 0.12 * dtN;
        gy += (ly - gy) * 0.12 * dtN;
      }

      const R = Math.min(Math.max(Math.min(w, h) * 0.3, 200), 340);
      for (const b of blobs) {
        // Spring back toward the slow wander anchor.
        const a = anchorOf(b, t);
        b.vx += (a.ax - b.x) * 0.014 * dtN;
        b.vy += (a.ay - b.y) * 0.014 * dtN;

        // The cursor parts the liquid: push nearby blobs away.
        const dx = b.x - lx;
        const dy = b.y - ly;
        const d2 = dx * dx + dy * dy;
        if (inside && d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / R) * (1 - d / R) * (1.1 + stir * 1.8);
          b.vx += (dx / d) * f * dtN;
          b.vy += (dy / d) * f * dtN;
        }

        const damp = Math.pow(0.93, dtN);
        b.vx *= damp;
        b.vy *= damp;
        const v = Math.hypot(b.vx, b.vy);
        if (v > 10) {
          b.vx = (b.vx / v) * 10;
          b.vy = (b.vy / v) * 10;
        }
        b.x += b.vx * dtN;
        b.y += b.vy * dtN;
      }

      ctx.clearRect(0, 0, w, h);
      for (const b of blobs) drawBlob(b);
      drawCursorGlow();
      edgeFade();

      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || reduced.matches) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    // Single calm frame for reduced-motion users: same composition, no loop.
    const drawStatic = () => {
      if (w === 0) resize();
      if (w === 0) return;
      ctx.clearRect(0, 0, w, h);
      for (const b of blobs) {
        const a = anchorOf(b, 4.2);
        b.x = a.ax;
        b.y = a.ay;
        drawBlob(b);
      }
      edgeFade();
    };

    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      lastMove = performance.now();
      const lx = px - rect.left;
      const ly = py - rect.top;
      inside =
        lx >= -40 && ly >= -40 && lx <= rect.width + 40 && ly <= rect.height + 40;
      if (!seenPointer) {
        seenPointer = true;
        gx = lx;
        gy = ly;
      }
    };
    const onLeave = () => {
      inside = false;
    };

    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        if (reduced.matches) drawStatic();
      }, 180);
    };

    const io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      if (inView) start();
      else stop();
    });

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onReducedChange = () => {
      if (reduced.matches) {
        stop();
        drawStatic();
      } else {
        start();
      }
    };

    resize();
    io.observe(canvas);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("blur", onLeave);
    window.addEventListener("resize", onResize);
    onScroll = () => {
      rect = canvas.getBoundingClientRect();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    reduced.addEventListener("change", onReducedChange);

    if (reduced.matches) drawStatic();
    else start();

    return () => {
      stop();
      io.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("resize", onResize);
      if (onScroll) window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onReducedChange);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="vos-fluid-bg pointer-events-none absolute inset-0"
    >
      <canvas ref={canvasRef} className="vos-fluid-canvas block h-full w-full" />
    </div>
  );
}
