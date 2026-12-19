"use client";

import { useEffect } from "react";

/*
 * MotionLayer — bra-ko.com-inspired interaction system, adapted to Meridian:
 *   1. Adaptive custom cursor: a difference-blend dot pinned to the pointer
 *      plus an eased contextual pill (TYPE / DRAG / OPEN) that crossfades
 *      from the same centre. Disabled for touch devices and reduced motion.
 *   2. Magnetic elements: [data-magnetic] buttons lean toward the pointer
 *      (a few px, contents follow a little further) and spring back.
 *   3. Lenis smooth scrolling for the wheel, with native anchors.
 * All of it is landing-only chrome: nothing outside `.vos` pages is touched.
 */

const FINE = "(hover: hover) and (pointer: fine)";
const REDUCED = "(prefers-reduced-motion: reduce)";

export default function MotionLayer() {
  useEffect(() => {
    const fine = window.matchMedia(FINE);
    const reduced = window.matchMedia(REDUCED);
    if (!fine.matches || reduced.matches) return;

    /* ---------------- adaptive cursor ---------------- */

    const dot = document.createElement("div");
    dot.className = "vos-cursor";
    dot.setAttribute("aria-hidden", "true");

    const pill = document.createElement("div");
    pill.className = "vos-cursor-pill";
    pill.setAttribute("aria-hidden", "true");
    const pillLabel = document.createElement("span");
    pillLabel.className = "vos-cursor-pill__label";
    pill.appendChild(pillLabel);

    document.body.appendChild(dot);
    document.body.appendChild(pill);
    document.documentElement.classList.add("vos-cursor-on");

    const pointer = { x: -100, y: -100, pillX: -100, pillY: -100, seen: false };
    let state = "idle";
    let label = "";
    let raf = 0;

    const CLICKABLE =
      'a, button, [role="button"], summary, label[for], [data-cursor="click"]';
    const TEXT =
      'input:not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

    const resolveState = (target: Element | null): { state: string; label: string } => {
      if (!target) return { state: "idle", label: "" };
      if (target.closest('[data-cursor="native"]')) return { state: "native", label: "" };
      if (target.closest('[data-cursor="drag"]')) return { state: "drag", label: "DRAG" };
      const labelled = target.closest("[data-cursor-label]");
      if (labelled) return { state: "label", label: labelled.getAttribute("data-cursor-label") || "" };
      const text = target.closest(TEXT);
      if (text) return { state: "text", label: "TYPE" };
      const click = target.closest(CLICKABLE);
      if (click) return { state: "click", label: "" };
      return { state: "idle", label: "" };
    };

    const render = () => {
      raf = 0;
      pointer.pillX += (pointer.x - pointer.pillX) * 0.2;
      pointer.pillY += (pointer.y - pointer.pillY) * 0.2;

      dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
      pill.style.transform = `translate3d(${pointer.pillX}px, ${pointer.pillY}px, 0)`;

      dot.dataset.state = state;
      pill.dataset.state = state;
      pillLabel.textContent = label;
      const visible = pointer.seen && state !== "native";
      dot.style.opacity = visible ? "" : "0";
      pill.style.opacity =
        visible && (state === "text" || state === "drag" || state === "label") ? "" : "0";

      if (Math.abs(pointer.x - pointer.pillX) + Math.abs(pointer.y - pointer.pillY) > 0.05) {
        raf = requestAnimationFrame(render);
      }
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.seen) {
        pointer.seen = true;
        pointer.pillX = pointer.x;
        pointer.pillY = pointer.y;
      }
      const next = resolveState(e.target instanceof Element ? e.target : null);
      if (next.state !== state || next.label !== label) {
        state = next.state;
        label = next.label;
      }
      kick();
    };

    const onLeave = () => {
      pointer.seen = false;
      kick();
    };
    const onEnter = () => {
      pointer.seen = true;
      kick();
    };
    const onDown = () => {
      if (state === "idle") state = "down";
      kick();
    };
    const onUp = () => {
      if (state === "down") state = "idle";
      kick();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerdown", onDown);
    document.documentElement.addEventListener("pointerup", onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.documentElement.addEventListener("pointerenter", onEnter);

    /* ---------------- magnetic elements ---------------- */

    const PULL = 0.28;
    const MAX = 7;
    const INNER = 0.5;

    const bindMagnetic = (el: HTMLElement) => {
      if (el.dataset.magneticBound) return;
      el.dataset.magneticBound = "1";
      let magneticRaf = 0;
      let tx = 0, ty = 0, x = 0, y = 0;
      const kids = [...el.children] as HTMLElement[];
      const step = () => {
        magneticRaf = 0;
        x += (tx - x) * 0.22;
        y += (ty - y) * 0.22;
        el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        kids.forEach((k) => {
          k.style.translate = `${(x * INNER).toFixed(2)}px ${(y * INNER).toFixed(2)}px`;
        });
        if (Math.abs(tx - x) + Math.abs(ty - y) > 0.05) magneticRaf = requestAnimationFrame(step);
      };
      const kickMagnetic = () => {
        if (!magneticRaf) magneticRaf = requestAnimationFrame(step);
      };
      const onMagneticMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        tx = Math.max(-MAX, Math.min(MAX, dx * PULL));
        ty = Math.max(-MAX, Math.min(MAX, dy * PULL));
        kickMagnetic();
      };
      const onMagneticLeave = () => {
        tx = 0;
        ty = 0;
        kickMagnetic();
      };
      el.addEventListener("pointermove", onMagneticMove);
      el.addEventListener("pointerleave", onMagneticLeave);
    };

    const scan = () => {
      document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach(bindMagnetic);
    };
    scan();
    const observer = new MutationObserver(scan);
    observer.observe(document.body, { childList: true, subtree: true });

    /* ---------------- lenis smooth scroll ---------------- */

    let lenis: { raf: (t: number) => void; destroy: () => void } | null = null;
    let frame = 0;
    let cancelled = false;
    let teardownScroll: (() => void) | null = null;

    void (async () => {
      try {
        const { default: Lenis } = await import("lenis");
        if (cancelled) return;
        const instance = new Lenis({ anchors: true, duration: 1.05 });
        lenis = instance as unknown as { raf: (t: number) => void; destroy: () => void };
        const loop = (time: number) => {
          lenis?.raf(time);
          frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        teardownScroll = () => {
          cancelAnimationFrame(frame);
          instance.destroy();
        };
      } catch {
        /* smooth scroll is a progressive enhancement — ignore load failures */
      }
    })();

    return () => {
      cancelled = true;
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.documentElement.removeEventListener("pointerenter", onEnter);
      if (raf) cancelAnimationFrame(raf);
      dot.remove();
      pill.remove();
      document.documentElement.classList.remove("vos-cursor-on");
      teardownScroll?.();
      lenis?.destroy();
    };
  }, []);

  return null;
}
