"use client";

import { useEffect } from "react";

/* Hydration resets the scroll position on a cold load, so deep links such as
   /research/managed#managed-form would otherwise land at the top of the page. */
export default function HashScroll() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let cancelled = false;
    const jump = () => {
      if (!cancelled) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    jump();
    const frame = requestAnimationFrame(jump);
    document.fonts?.ready.then(jump).catch(() => {});
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
