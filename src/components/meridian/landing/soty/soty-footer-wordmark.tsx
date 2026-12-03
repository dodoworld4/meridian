"use client";

/*
 * FooterWordmark — the closing signature, made of atoms.
 *
 * A canvas particle field: hundreds of points start scattered on wide
 * orbits around the centre, whirl inward with a tangential spin and
 * assemble into the word "Meridian." (targets are sampled from the
 * word itself, rendered in the page's display serif). Once formed,
 * each particle keeps a small orbital wobble so the word shimmers
 * alive. The final period is drawn entirely in the house lilac.
 *
 * Run the cursor through it and the atoms react instantly — shoved
 * away from the pointer AND dragged along its motion, so a fast
 * swipe flings them like dust in wind. Stiff springs snap them back
 * almost immediately. Click the mark and it scatters, then rebuilds
 * itself.
 *
 * Sized quiet: this is a signature, not a billboard.
 *
 * Dependency-free · DPR-aware · pauses off-screen · falls back to a
 * static serif word under prefers-reduced-motion.
 */

import { useEffect, useRef, useState } from "react";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  r: number;
  ci: number; // palette index
  wob: number; // orbital wobble radius
  ws: number; // wobble speed
  ph: number; // wobble phase
};

/* tuned physics — the pointer shoves atoms out of the way AND carries
   them with its motion; stiff springs snap everything back at once */
const SPRING = 0.026;
const DAMP = 0.80;
const PUSH = 3.0;
const RADIUS = 110;
const DRAG = 0.30; // how much of the pointer velocity atoms inherit

const PALETTE = [
  "rgba(214, 203, 245, 0.95)", // bright lavender
  "rgba(167, 139, 250, 0.85)", // royal lavender
  "rgba(124, 88, 222, 0.72)",  // royal purple
  "rgba(242, 237, 227, 0.92)", // warm ivory
  "rgba(95, 47, 180, 0.80)",   // deep royal
  "rgba(198, 180, 234, 0.98)", // house lilac — the period
];

export function FooterWordmark({ text = "Meridian." }: { text?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scatterRef = useRef<(() => void) | null>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let raf = 0;
    let inView = false;
    let particles: Particle[] = [];
    let fontPx = 60;
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, lx: -9999, ly: -9999 };

    const build = (scatterOnly = false) => {
      const rect = wrap.getBoundingClientRect();
      W = Math.max(280, rect.width);
      H = Math.max(72, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* read the same display face the page uses */
      const probe = document.createElement("span");
      probe.className = "soty-display";
      probe.style.position = "absolute";
      probe.style.opacity = "0";
      probe.style.pointerEvents = "none";
      probe.textContent = text;
      wrap.appendChild(probe);
      const family = getComputedStyle(probe).fontFamily || "serif";
      wrap.removeChild(probe);

      /* rasterise the word and sample its pixels */
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(W));
      off.height = Math.max(1, Math.round(H));
      const octx = off.getContext("2d");
      if (!octx) return;

      octx.font = `400 100px ${family}`;
      const measured100 = octx.measureText(text).width || 1;
      /* the signature stays composed: never fill the width, keep air */
      fontPx = Math.min(((W * 0.86) / measured100) * 100, H * 0.66);
      octx.font = `400 ${fontPx}px ${family}`;
      if ("letterSpacing" in octx) {
        (octx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${fontPx * 0.012}px`;
      }
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillStyle = "#fff";
      octx.fillText(text, W / 2, H / 2);

      /* where does the final period begin? (measured at 100px, rescaled) */
      const word100 = octx.measureText(text.replace(/\.$/, "")).width;
      const full100 = octx.measureText(text).width;
      const x0 = W / 2 - (full100 * fontPx) / 200;
      const dotX = x0 + (word100 * fontPx) / 100;

      const data = octx.getImageData(0, 0, off.width, off.height).data;
      const gap = Math.max(3, Math.round(fontPx / 26));
      const pts: Array<[number, number, boolean]> = [];
      for (let y = 0; y < H; y += gap) {
        for (let x = 0; x < W; x += gap) {
          if (data[(y * off.width + x) * 4 + 3] > 120) {
            const isDot = x >= dotX - gap && y > H / 2 + fontPx * 0.08;
            pts.push([x, y, isDot]);
          }
        }
      }
      if (!pts.length) return;

      /* cap the count so huge screens stay smooth */
      const cap = W < 640 ? 1400 : 2600;
      const stride = pts.length > cap ? pts.length / cap : 1;
      const cx = W / 2;
      const cy = H / 2;
      const next: Particle[] = [];
      for (let i = 0; i < pts.length; i += stride) {
        const [tx, ty, isDot] = pts[Math.floor(i)];
        /* start scattered on a wide ring around the centre with a
           tangential kick — the spring turns that into a whirling
           spiral that settles into the letters */
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.max(W, H) * (0.3 + Math.random() * 0.45);
        const spin = 1.6 + Math.random() * 2.6;
        next.push({
          x: cx + Math.cos(ang) * rad,
          y: cy + Math.sin(ang) * rad * 0.7,
          vx: -Math.sin(ang) * spin,
          vy: Math.cos(ang) * spin,
          tx,
          ty,
          r: 0.9 + Math.random() * 1.1,
          ci: isDot
            ? 5
            : Math.random() < 0.62
              ? 0
              : Math.random() < 0.45
                ? 1
                : Math.random() < 0.6
                  ? 2
                  : Math.random() < 0.85
                    ? 3
                    : 4,
          wob: 0.8 + Math.random() * 1.5,
          ws: 0.5 + Math.random() * 1.1,
          ph: Math.random() * Math.PI * 2,
        });
      }
      particles = next;
      if (scatterOnly) {
        /* keep the assembled word but fling every atom out again —
           the spring pulls the signature back together */
        for (const p of particles) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.max(W, H) * (0.3 + Math.random() * 0.45);
          p.x = cx + Math.cos(ang) * rad;
          p.y = cy + Math.sin(ang) * rad * 0.7;
          p.vx = -Math.sin(ang) * (2.0 + Math.random() * 2.6);
          p.vy = Math.cos(ang) * (2.0 + Math.random() * 2.6);
        }
      }
    };

    scatterRef.current = () => build(true);

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      const t = performance.now() / 1000;
      const cursorIn = mouse.x > -999;

      /* pointer velocity decays when the hand is still — the drag
         impulse must feel like the cursor is moving, not hovering */
      mouse.vx *= 0.8;
      mouse.vy *= 0.8;

      /* batch draws per colour — one fill call per palette entry.
         Atoms inside the pointer's radius are held back and drawn
         afterwards, lit up, so touch reads as light */
      for (let ci = 0; ci < PALETTE.length; ci++) {
        ctx.beginPath();
        ctx.fillStyle = PALETTE[ci];
        let dirty = false;
        for (const p of particles) {
          if (p.ci !== ci) continue;

          const wx = p.tx + Math.cos(t * p.ws + p.ph) * p.wob;
          const wy = p.ty + Math.sin(t * p.ws * 0.9 + p.ph) * p.wob;
          p.vx += (wx - p.x) * SPRING;
          p.vy += (wy - p.y) * SPRING;

          /* cursor push + drag — instant, physical */
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const d2 = mdx * mdx + mdy * mdy;
          let lit = 0;
          if (d2 < RADIUS * RADIUS) {
            const d = Math.sqrt(d2) || 1;
            lit = 1 - d / RADIUS;
            const f = lit * PUSH;
            p.vx += (mdx / d) * f + mouse.vx * lit * DRAG;
            p.vy += (mdy / d) * f + mouse.vy * lit * DRAG;
          }

          p.vx *= DAMP;
          p.vy *= DAMP;
          p.x += p.vx;
          p.y += p.vy;

          if (cursorIn && lit > 0) continue; /* drawn in the lit pass */
          ctx.moveTo(p.x + p.r, p.y);
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          dirty = true;
        }
        if (dirty) ctx.fill();

        /* lit pass — atoms the cursor is touching glow brighter,
           swell slightly and shift toward ivory */
        for (const p of particles) {
          if (p.ci !== ci) continue;
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const d2 = mdx * mdx + mdy * mdy;
          if (!cursorIn || d2 >= RADIUS * RADIUS) continue;
          const lit = 1 - Math.sqrt(d2) / RADIUS;
          const r = p.r * (1 + lit * 0.7);
          ctx.fillStyle = `rgba(${lit > 0.5 ? "242, 237, 227" : "214, 203, 245"}, ${Math.min(1, 0.6 + lit * 0.5)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      /* cursor orb — a soft lens of light that follows the hand */
      if (cursorIn) {
        const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 24);
        grad.addColorStop(0, "rgba(124, 88, 222, 0.28)");
        grad.addColorStop(1, "rgba(124, 88, 222, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(198, 180, 234, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!raf && inView) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          inView = e.isIntersecting;
          if (inView) start();
          else stop();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(wrap);

    const onMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (mouse.lx > -999) {
        /* instant velocity estimate — this is what makes the drag
           impulse feel physical rather than syrupy */
        mouse.vx = (nx - mouse.lx) * 0.6;
        mouse.vy = (ny - mouse.ly) * 0.6;
      }
      mouse.lx = nx;
      mouse.ly = ny;
      mouse.x = nx;
      mouse.y = ny;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
      mouse.lx = -9999;
      mouse.ly = -9999;
      mouse.vx = 0;
      mouse.vy = 0;
    };
    wrap.addEventListener("pointermove", onMove, { passive: true });
    wrap.addEventListener("pointerleave", onLeave, { passive: true });

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => build(false), 160);
    };
    window.addEventListener("resize", onResize);

    build(false);
    /* re-sample once webfonts land so the letters use the real face */
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => build(false)).catch(() => undefined);
    }
    start();

    return () => {
      stop();
      io.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      if (resizeTimer) clearTimeout(resizeTimer);
      scatterRef.current = null;
    };
  }, [reduced, text]);

  if (reduced) {
    return (
      <div className="select-none" aria-hidden>
        <p className="soty-display text-center text-[clamp(40px,6vw,88px)] leading-[0.95] text-[var(--soty-paper)] opacity-80">
          {text}
        </p>
        <p className="hud mt-5 flex items-center justify-center gap-2.5 text-[var(--soty-mut)]">
          <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)]" aria-hidden />
          {text} — assembled from {text.length * 30} points of light
        </p>
      </div>
    );
  }

  return (
    <div>
      <span className="sr-only">{text}</span>
      <div aria-hidden className="select-none">
        <div
          ref={wrapRef}
          onClick={() => scatterRef.current?.()}
          title="Click to scatter — hover to disturb"
          className="relative h-[clamp(64px,9vw,132px)] w-full cursor-crosshair"
        >
          <canvas ref={canvasRef} className="absolute inset-0" />
        </div>
        <p className="hud mt-5 flex items-center justify-center gap-2.5 text-[var(--soty-mut)]">
          <span className="soty-blip inline-block size-1.5 rounded-full bg-[var(--soty-acid)]" aria-hidden />
          run your cursor through it
        </p>
      </div>
    </div>
  );
}
