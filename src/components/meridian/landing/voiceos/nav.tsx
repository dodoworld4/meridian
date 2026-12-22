"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "./ui";
import { useCompactNav } from "./use-compact-nav";

/* Real routes, not anchors — the nav should move through the site. */
const links = [
  { label: "Product", href: "/research/product" },
  { label: "How it works", href: "/research/method" },
  { label: "Managed research", href: "/research/managed" },
  { label: "Pricing", href: "/research/pricing" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#126FF6] focus-visible:ring-offset-2 focus-visible:ring-offset-white";

export default function Nav({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  const [open, setOpen] = useState(false);
  const compact = useCompactNav();

  /* Close the mobile menu if the viewport grows past its breakpoint. */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const apply = () => mq.matches && setOpen(false);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  /* Lock body scroll while the mobile menu is open. */
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-4">
      {/* data-compact flips on scroll to deepen the surface only; height and
          alignment stay fixed so the bar never resizes (see voiceos.css). */}
      <nav
        data-compact={compact}
        className="vos-nav-surface relative mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-2 rounded-full pl-4 pr-1.5 sm:pr-2"
      >
        <div className="flex shrink-0 items-center">
          <Logo />
        </div>

        {/* links sit in the middle of the bar on desktop */}
        <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className={`vos-nav-link inline-flex items-center text-[14px] font-medium text-[#4b5563] transition-colors hover:text-[#0a0a0a] ${focusRing}`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className={`vos-nav-link hidden cursor-pointer items-center text-[14px] font-medium text-[#4b5563] transition-colors hover:text-[#0a0a0a] sm:inline-flex ${focusRing}`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => onNavigate(signedIn ? "app" : "signup")}
            className={`vos-nav-cta inline-flex h-9 items-center justify-center px-4 ${focusRing}`}
          >
            Start free trial
          </button>

          {/* mobile: the menu button is always visible on top */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="vos-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={`grid size-9 cursor-pointer place-items-center rounded-full text-[#3f4340] transition-colors hover:bg-[rgba(19,21,18,0.05)] hover:text-[#0a0a0a] md:hidden ${focusRing}`}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {open && (
          <div
            id="vos-mobile-menu"
            className="vos-nav-menu absolute inset-x-0 top-[calc(100%+8px)] md:hidden"
          >
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`vos-nav-menu-item flex w-full items-center ${focusRing}`}
              >
                {l.label}
              </Link>
            ))}
            <div className="my-1.5 h-px bg-[rgba(10,10,10,0.07)]" />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate("login");
              }}
              className={`vos-nav-menu-item flex w-full cursor-pointer items-center sm:hidden ${focusRing}`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNavigate(signedIn ? "app" : "signup");
              }}
              className={`vos-nav-cta mt-1.5 flex h-11 w-full cursor-pointer items-center justify-center ${focusRing}`}
            >
              {signedIn ? "Open workspace" : "Start free trial"}
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
