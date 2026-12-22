"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "./ui";
import { MeridianWordmark } from "../logo";
import { useCompactNav } from "./use-compact-nav";

/*
 * Shared chrome for every page outside the landing:
 * research pages, legal pages and the 404. Same glass pill nav
 * and DM Mono watermark footer as the landing, but every link
 * points at a real route so the site reads as one product.
 *
 * Each page passes its own accent through the --page-accent CSS
 * variable set on the page wrapper; the chrome and content fall
 * back to the brand blue when it is not set.
 */

const siteLinks = [
  { label: "Product", href: "/research/product" },
  { label: "How it works", href: "/research/method" },
  { label: "Pricing", href: "/research/pricing" },
  { label: "FAQ", href: "/research/faq" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#126FF6] focus-visible:ring-offset-2 focus-visible:ring-offset-white";

export function VosSiteNav({ active }: { active?: string }) {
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
      <nav
        data-compact={compact}
        className="vos-nav-surface relative mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-2 rounded-full pl-4 pr-1.5 sm:pr-2"
      >
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Meridian home">
          <LogoMark />
          <MeridianWordmark className="text-[19px] text-[#0a0a0a]" />
        </Link>

        <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
          {siteLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`vos-nav-link inline-flex items-center text-[14px] font-medium transition-colors ${focusRing} ${
                active === l.href
                  ? "text-[var(--page-accent,#126FF6)]"
                  : "text-[#4b5563] hover:text-[#0a0a0a]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Link
            href="/#/login"
            className={`vos-nav-link hidden items-center text-[14px] font-medium text-[#4b5563] transition-colors hover:text-[#0a0a0a] sm:inline-flex ${focusRing}`}
          >
            Log in
          </Link>
          <Link
            href="/#/signup"
            data-magnetic
            className={`vos-nav-cta inline-flex h-9 items-center justify-center px-4 ${focusRing}`}
          >
            Start free trial
          </Link>

          {/* mobile: the menu button is always visible on top */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="vos-site-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={`grid size-9 cursor-pointer place-items-center rounded-full text-[#3f4340] transition-colors hover:bg-[rgba(19,21,18,0.05)] hover:text-[#0a0a0a] md:hidden ${focusRing}`}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* mobile dropdown, anchored to the capsule itself */}
        {open && (
          <div
            id="vos-site-mobile-menu"
            className="vos-nav-menu absolute inset-x-0 top-[calc(100%+8px)] md:hidden"
          >
            {siteLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                aria-current={active === l.href ? "page" : undefined}
                className={`vos-nav-menu-item flex w-full items-center ${focusRing}`}
              >
                {l.label}
              </Link>
            ))}
            <div className="my-1.5 h-px bg-[rgba(10,10,10,0.07)]" />
            <Link
              href="/#/login"
              onClick={() => setOpen(false)}
              className={`vos-nav-menu-item flex w-full items-center sm:hidden ${focusRing}`}
            >
              Log in
            </Link>
            <Link
              href="/#/signup"
              onClick={() => setOpen(false)}
              className={`vos-nav-cta mt-1.5 flex h-11 w-full items-center justify-center ${focusRing}`}
            >
              Start free trial
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}

export function VosSiteFooter() {
  return (
    <footer className="overflow-hidden bg-white px-6 pt-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          <div>
            <h4 className="font-mono text-[15px] font-medium text-[#0a0a0a]">Product</h4>
            <ul className="mt-4 space-y-3">
              {[
                { label: "Overview", href: "/research/product" },
                { label: "Managed research", href: "/research/managed" },
                { label: "How it works", href: "/research/method" },
                { label: "Pricing", href: "/research/pricing" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-mono text-[15px] font-medium text-[#0a0a0a]">Resources</h4>
            <ul className="mt-4 space-y-3">
              {[
                { label: "FAQ", href: "/research/faq" },
                { label: "Connect ChatGPT", href: "/connect/chatgpt" },
                { label: "Sample workspace", href: "/#/app/prospects" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-mono text-[15px] font-medium text-[#0a0a0a]">Company</h4>
            <ul className="mt-4 space-y-3">
              {[
                { label: "Contact sales", href: "mailto:dodoworld04@gmail.com" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-mono text-[15px] font-medium text-[#0a0a0a]">Legal</h4>
            <ul className="mt-4 space-y-3">
              {[
                { label: "Terms of use", href: "/terms" },
                { label: "Privacy policy", href: "/privacy" },
                { label: "Security", href: "/security" },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="vos-watermark mt-14 text-center font-mono text-[clamp(72px,17vw,260px)] font-medium"
        >
          meridian
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#f1f3f6] py-6">
          <p className="font-mono text-[12px] text-[#6b7280]">
            Copyright © 2026 Meridian. All rights reserved.
          </p>
          <p className="font-mono text-[12px] text-[#6b7280]">
            AI prospect research for outbound sales
          </p>
        </div>
      </div>
    </footer>
  );
}

export function VosPageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-[#f1f3f6] px-6 pb-16 pt-36 sm:pb-20 sm:pt-44">
      <div className="mx-auto max-w-4xl text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--page-accent,#126FF6)]">
          {eyebrow}
        </p>
        <h1 className="mt-5 text-[clamp(40px,7vw,76px)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#0a0a0a]">
          {title}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-[19px] leading-relaxed text-[#4b5563]">
          {description}
        </p>
        {children && <div className="mt-9 flex flex-wrap items-center justify-center gap-4">{children}</div>}
      </div>
    </section>
  );
}
