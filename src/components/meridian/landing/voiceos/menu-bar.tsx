"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MeridianMark, MeridianWordmark } from "../logo";

type NavView = "pricing" | "login" | "signup" | "app";

const navLinks = [
  { label: "Product", href: "/research/product" },
  { label: "How it works", href: "/research/method" },
  { label: "Managed research", href: "/research/managed" },
  { label: "Pricing", href: "/research/pricing" },
  { label: "FAQ", href: "/research/faq" },
];

export function MeridianMenuBar({
  signedIn = false,
  active,
  onNavigate,
}: {
  tone?: "dark" | "light";
  signedIn?: boolean;
  active?: string;
  onNavigate?: (view: NavView) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => { if (mq.matches) setMobileOpen(false); };
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const primaryLabel = signedIn ? "Open workspace" : "Start free trial";

  const primaryButton = onNavigate ? (
    <button
      type="button"
      onClick={() => { setMobileOpen(false); onNavigate(signedIn ? "app" : "signup"); }}
      className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-[#111318] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#272b35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
    >
      {primaryLabel}
    </button>
  ) : (
    <Link
      href={signedIn ? "/#/app" : "/#/signup"}
      onClick={() => setMobileOpen(false)}
      className="inline-flex h-8 items-center justify-center rounded-md bg-[#111318] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#272b35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
    >
      {primaryLabel}
    </Link>
  );

  const loginLink = onNavigate ? (
    <button
      type="button"
      onClick={() => { setMobileOpen(false); onNavigate("login"); }}
      className="inline-flex h-8 cursor-pointer items-center rounded-md px-2.5 text-[12.5px] font-medium text-[#4b5563] transition-colors hover:bg-[#f3f4f6] hover:text-[#111318]"
    >
      Log in
    </button>
  ) : (
    <Link
      href="/#/login"
      onClick={() => setMobileOpen(false)}
      className="inline-flex h-8 items-center rounded-md px-2.5 text-[12.5px] font-medium text-[#4b5563] transition-colors hover:bg-[#f3f4f6] hover:text-[#111318]"
    >
      Log in
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-[#e5e7eb] bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-7">
          <Link
            href="/"
            aria-label="Meridian home"
            onClick={() => setMobileOpen(false)}
            className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-[#1d4ed8]"
          >
            <MeridianMark size={21} />
            <MeridianWordmark className="text-[16px] font-semibold tracking-[-0.02em] text-[#111318]" />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => {
              const isActive = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#f3f4f6] text-[#111318]"
                      : "text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111318]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {!signedIn && loginLink}
          <Link
            href="/contact"
            className="inline-flex h-8 items-center rounded-md border border-[#d1d5db] bg-white px-3 text-[12.5px] font-medium text-[#111318] transition-colors hover:bg-[#f7f7f8]"
          >
            Book a demo
          </Link>
          {primaryButton}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="grid size-9 place-items-center rounded-md border border-[#e5e7eb] text-[#111318] lg:hidden"
        >
          {mobileOpen ? <X size={17} /> : <Menu size={17} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#e5e7eb] bg-white px-5 py-4 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2.5 py-2 text-[14px] font-medium text-[#111318] hover:bg-[#f3f4f6]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/contact"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-2.5 py-2 text-[14px] font-medium text-[#4b5563] hover:bg-[#f3f4f6]"
            >
              Book a demo
            </Link>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#e5e7eb] pt-3">
              {!signedIn && loginLink}
              {primaryButton}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
