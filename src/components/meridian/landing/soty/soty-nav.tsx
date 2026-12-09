"use client";

/*
 * Meridian nav — a thin black glass bar that never hides.
 * The wordmark is set like a maison: serif small-caps, wide
 * tracking, quiet. Links are hairline mono; the CTA is one
 * solid royal pill. Below the lg breakpoint links collapse
 * into a compact menu panel.
 *
 * The mark: a globe crossed by its meridian — the brand
 * literal, drawn in ivory hairlines with one royal point of
 * light where the line crests the ring.
 */

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * LogoMark — a globe crossed by its meridian.
 * Pure SVG, no dependencies. Ivory hairlines, one royal point.
 */
export function LogoMark({ className }: { className?: string }) {
  const gid = useId();
  return (
    <span
      className={cn("soty-logo-glow relative inline-flex items-center justify-center", className)}
      aria-hidden
    >
      <svg viewBox="0 0 36 36" className="size-full" fill="none">
        {/* globe outline */}
        <circle cx="18" cy="18" r="13.5" stroke="rgba(242, 237, 227, 0.42)" strokeWidth="1.1" />
        {/* the meridian — the brand line */}
        <ellipse cx="18" cy="18" rx="6" ry="13.5" stroke="rgba(242, 237, 227, 0.92)" strokeWidth="1.3" />
        {/* equator */}
        <line x1="4.5" y1="18" x2="31.5" y2="18" stroke="rgba(242, 237, 227, 0.28)" strokeWidth="0.9" />
        {/* the royal point where the meridian crests the ring */}
        <circle cx="18" cy="4.5" r="2.2" fill={`url(#${gid})`} />
        <defs>
          <linearGradient id={gid} x1="15" y1="2" x2="21" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#c6b4ea" />
            <stop offset="1" stopColor="#7c4dd0" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}

const LINKS: Array<{ label: string; hash: string }> = [
  { label: "Product", hash: "#product" },
  { label: "Flow", hash: "#flow" },
  { label: "Command", hash: "#command" },
  { label: "Pricing", hash: "#pricing" },
  { label: "Managed research", hash: "#managed-research" },
  { label: "FAQ", hash: "#faq" },
];

export function SotyNav({ onNavigate }: { onNavigate: (v: "pricing" | "login" | "signup" | "app") => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const go = (hash: string) => {
    setOpen(false);
    const el = document.querySelector(hash);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-[80]">
      <div
        className={cn(
          "border-b transition-colors duration-500",
          scrolled || open
            ? "border-[var(--soty-line-d)] bg-[rgba(8,4,16,0.72)] backdrop-blur-xl"
            : "border-transparent bg-transparent"
        )}
      >
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 md:px-10">
          {/* wordmark — condenses once scrolled */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="Meridian — back to top"
            className={cn(
              "group flex items-center gap-3 transition-[padding] duration-500",
              scrolled ? "py-2.5" : "py-4"
            )}
          >
            <LogoMark className="size-7" />
            <span className="soty-wordmark text-[13px] text-[var(--soty-paper)]">
              Meridian
            </span>
          </button>

          {/* center links */}
          <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
            {LINKS.map((l) => (
              <button
                key={l.hash}
                type="button"
                onClick={() => go(l.hash)}
                className="hud group relative py-2 text-[var(--soty-mut)] transition-colors hover:text-[var(--soty-paper)]"
              >
                {l.label}
                <span
                  className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-[rgba(198,180,234,0.7)] transition-transform duration-300 group-hover:scale-x-100"
                  aria-hidden
                />
              </button>
            ))}
          </nav>

          {/* actions */}
          <div className={cn("flex items-center gap-3 transition-[padding] duration-500", scrolled ? "py-2" : "py-3")}>
            <button
              type="button"
              onClick={() => onNavigate("login")}
              className="hud hidden px-3 py-2 text-[var(--soty-mut)] transition-colors hover:text-[var(--soty-paper)] sm:block"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => onNavigate("signup")}
              className="soty-btn-royal hud rounded-full px-5 py-2.5"
            >
              Get access
            </button>

            {/* mobile menu toggle */}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="soty-mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="flex size-10 flex-col items-center justify-center gap-[6px] rounded-full border border-[var(--soty-line-d)] transition-colors hover:border-[rgba(198,180,234,0.5)] lg:hidden"
            >
              <span
                className={cn(
                  "h-px w-4 bg-[var(--soty-paper)] transition-transform duration-300",
                  open && "translate-y-[3.5px] rotate-45"
                )}
              />
              <span
                className={cn(
                  "h-px w-4 bg-[var(--soty-paper)] transition-transform duration-300",
                  open && "-translate-y-[3.5px] -rotate-45"
                )}
              />
            </button>
          </div>
        </div>

        {/* mobile menu panel */}
        {open ? (
          <div
            id="soty-mobile-menu"
            className="soty-pop border-t border-[var(--soty-line-d)] bg-[rgba(8,4,16,0.94)] backdrop-blur-xl lg:hidden"
          >
            <nav aria-label="Mobile" className="mx-auto flex max-w-[1600px] flex-col px-5 md:px-10">
              {LINKS.map((l) => (
                <button
                  key={l.hash}
                  type="button"
                  onClick={() => go(l.hash)}
                  className="hud flex items-center justify-between border-b border-[var(--soty-line-d)] py-4 text-left text-[var(--soty-paper)]/85 transition-colors hover:text-[var(--soty-acid)]"
                >
                  {l.label}
                  <span className="text-[var(--soty-acid)]" aria-hidden>
                    →
                  </span>
                </button>
              ))}
              <div className="flex items-center gap-3 py-4">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onNavigate("login");
                  }}
                  className="hud flex-1 rounded-full border border-[var(--soty-line-d)] py-3 text-[var(--soty-mut)] transition-colors hover:border-[rgba(198,180,234,0.5)] hover:text-[var(--soty-paper)]"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onNavigate("signup");
                  }}
                  className="soty-btn-royal hud flex-1 rounded-full py-3"
                >
                  Get access
                </button>
              </div>
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  );
}
