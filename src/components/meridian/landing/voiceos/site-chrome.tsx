"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "./ui";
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
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav data-compact={compact} className="vos-glass-pill relative flex h-14 w-full items-center justify-between rounded-full pl-3 pr-2 sm:pl-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Meridian home">
          <LogoMark />
          <span className="text-[19px] font-semibold tracking-tight text-[#0a0a0a]">
            Meridian
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {siteLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`vos-nav-link text-[14px] font-medium transition-colors ${
                active === l.href
                  ? "text-[var(--page-accent,#126FF6)]"
                  : "text-[#374151] hover:text-[#0a0a0a]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/#/login"
            className="hidden text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a] sm:block"
          >
            Log in
          </Link>
          <Link
            href="/#/signup"
            data-magnetic
            className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-[#0a0a0a] px-3 text-[13px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] sm:px-5 sm:text-[14px]"
          >
            Start free trial
          </Link>

          {/* mobile: the menu button is always visible on top */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="vos-site-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 cursor-pointer place-items-center rounded-full text-[#374151] transition-colors hover:bg-[rgba(15,23,42,0.055)] hover:text-[#0a0a0a] md:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* mobile dropdown, anchored to the pill itself */}
        {open && (
          <div
            id="vos-site-mobile-menu"
            className="vos-shadow-lift absolute inset-x-0 top-[calc(100%+10px)] rounded-[26px] bg-white/95 p-3 backdrop-blur-xl md:hidden"
          >
            {siteLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-[#1f2937] transition-colors hover:bg-[#f2f6fd] hover:text-[#0a0a0a]"
              >
                {l.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-[#eef1f5]" />
            <Link
              href="/#/login"
              onClick={() => setOpen(false)}
              className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-[#1f2937] transition-colors hover:bg-[#f2f6fd] hover:text-[#0a0a0a] sm:hidden"
            >
              Log in
            </Link>
            <Link
              href="/#/signup"
              onClick={() => setOpen(false)}
              className="mt-1 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#126FF6] text-[15px] font-semibold text-white"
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
