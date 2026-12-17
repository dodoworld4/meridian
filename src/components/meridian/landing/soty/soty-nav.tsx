"use client";
import { MeridianMark } from "@/components/meridian/landing/logo";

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
import Link from "next/link";
import { researchNavigation } from "@/lib/research-navigation";

/*
 * LogoMark — a globe crossed by its meridian.
 * Pure SVG, no dependencies. Ivory hairlines, one royal point.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("soty-logo-glow relative inline-flex items-center justify-center", className)}
      aria-hidden
    >
      <MeridianMark size={28} className="size-full" />
    </span>
  );
}


export function SotyNav({ onNavigate, signedIn = false }: { onNavigate: (v: "pricing" | "login" | "signup" | "app") => void; signedIn?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);


  return (
    <header className="fixed inset-x-0 top-0 z-[80]">
      <div
        className={cn(
          "border-b transition-colors duration-500",
          scrolled || open
            ? "border-[var(--soty-line-d)] bg-panel backdrop-blur-xl"
            : "border-transparent bg-transparent"
        )}
      >
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 md:px-10">
          {/* wordmark — condenses once scrolled */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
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
            {researchNavigation.map((l) => (
              <Link
                key={l.slug}
                href={"/research/" + l.slug}
                className="hud group relative py-2 text-[var(--soty-mut)] transition-colors hover:text-[var(--soty-paper)]"
              >
                {l.label}
                <span
                  className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-[rgba(198,180,234,0.7)] transition-transform duration-300 group-hover:scale-x-100"
                  aria-hidden
                />
              </Link>
            ))}
          </nav>

          {/* actions */}
          <div className={cn("flex items-center gap-3 transition-[padding] duration-500", scrolled ? "py-2" : "py-3")}>
            <button
              type="button"
              onClick={() => onNavigate("login")}
              className={cn("hud hidden px-3 py-2 text-[var(--soty-mut)] transition-colors hover:text-[var(--soty-paper)]", !signedIn && "sm:block")}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => onNavigate(signedIn ? "app" : "signup")}
              className="soty-btn-royal hud rounded-full px-5 py-2.5"
            >
              {signedIn ? "Open workspace" : "Start free trial"}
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
            className="soty-pop border-t border-[var(--soty-line-d)] bg-panel backdrop-blur-xl lg:hidden"
          >
            <nav aria-label="Mobile" className="mx-auto flex max-w-[1600px] flex-col px-5 md:px-10">
              {researchNavigation.map((l) => (
                <Link
                  key={l.slug}
                  href={"/research/" + l.slug}
                  className="hud flex items-center justify-between border-b border-[var(--soty-line-d)] py-4 text-left text-[var(--soty-paper)]/85 transition-colors hover:text-[var(--soty-acid)]"
                >
                  {l.label}
                  <span className="text-[var(--soty-acid)]" aria-hidden>
                    →
                  </span>
                </Link>
              ))}
              {!signedIn && <div className="flex items-center gap-3 py-4">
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
              </div>}
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  );
}
