"use client";

import { useEffect, useRef } from "react";

export default function FluidBackground() {
  const backdrop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = backdrop.current;
    const hero = layer?.parentElement;
    if (!layer || !hero) return;

    const interactive = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let x = 0;
    let y = 0;

    function paint() {
      frame = 0;
      layer?.style.setProperty("--light-x", `${x}px`);
      layer?.style.setProperty("--light-y", `${y}px`);
    }

    function move(event: PointerEvent) {
      if (!interactive.matches || event.pointerType === "touch" || !layer) return;
      const rect = layer.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const horizontal = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const vertical = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      x = (horizontal - 0.5) * 180;
      y = (vertical - 0.5) * 120;
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function reset() {
      x = y = 0;
      if (!frame) frame = requestAnimationFrame(paint);
    }

    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    interactive.addEventListener("change", reset);
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      interactive.removeEventListener("change", reset);
      window.removeEventListener("blur", reset);
    };
  }, []);

  return (
    <div ref={backdrop} aria-hidden="true" className="vos-hero-light">
      <div className="vos-hero-fold vos-hero-fold-right" />
      <div className="vos-hero-fold vos-hero-fold-left" />
      <div className="vos-hero-light-center" />
    </div>
  );
}
