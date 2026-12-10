"use client";

import { useEffect, useRef, type CSSProperties } from "react";

const points = [
  [5, 25, 16, 0.8], [12, 13, 7, -0.4], [23, 31, 10, 0.55], [9, 49, 9, -0.55],
  [18, 58, 18, 0.72], [4, 78, 8, 0.25], [34, 14, 8, -0.36], [37, 89, 13, -0.55],
  [67, 12, 8, -0.35], [84, 19, 17, 0.8], [94, 31, 10, -0.55], [77, 38, 9, 0.45],
  [96, 52, 12, 0.6], [88, 64, 16, -0.75], [94, 83, 7, 0.48], [68, 92, 11, -0.45],
] as const;

export function HeroParticles() {
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = field.current;
    const hero = layer?.parentElement;
    if (!layer || !hero) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    let pointerX = 0;
    let pointerY = 0;
    let frame = 0;

    function draw() {
      frame = 0;
      if (!layer || !hero) return;
      if (motion.matches) {
        layer.style.removeProperty("--atoms-x");
        layer.style.removeProperty("--atoms-y");
        return;
      }
      const bounds = hero.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) return;
      const scroll = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height)));
      layer.style.setProperty("--atoms-x", pointerX + "px");
      layer.style.setProperty("--atoms-y", (pointerY + scroll * 68) + "px");
    }

    function requestDraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function move(event: PointerEvent) {
      if (motion.matches || !finePointer.matches || event.pointerType !== "mouse" || !hero) return;
      const rect = hero.getBoundingClientRect();
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 52;
      pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 36;
      requestDraw();
    }

    function reset() {
      pointerX = 0;
      pointerY = 0;
      requestDraw();
    }

    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", requestDraw, { passive: true });
    motion.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", requestDraw);
      motion.removeEventListener("change", reset);
    };
  }, []);

  return <div ref={field} className="meridian-hero-particles" aria-hidden>
    {points.map(([left, top, size, depth]) => (
      <i key={left + ":" + top} style={{ "--atom-left": left + "%", "--atom-top": top + "%", "--atom-size": size + "px", "--atom-depth": depth } as CSSProperties} />
    ))}
  </div>;
}
