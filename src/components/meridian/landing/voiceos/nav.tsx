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
];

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
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav data-compact={compact} className="vos-glass-pill relative flex h-14 w-full items-center justify-between rounded-full pl-3 pr-2 sm:pl-6">
        <div className="flex items-center gap-3">
          <Logo />

          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                className="vos-nav-link text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a]"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/research/pricing"
              className="vos-nav-link text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a]"
            >
              Pricing
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate("login")}
            className="vos-nav-link hidden cursor-pointer text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a] sm:block"
          >
            Log in
          </button>
          <button
            onClick={() => onNavigate(signedIn ? "app" : "signup")}
            data-magnetic
            className="inline-flex h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-[#0a0a0a] px-3 text-[13px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] sm:px-5 sm:text-[14px]"
          >
            {signedIn ? "Open workspace" : "Start free trial"}
          </button>

          {/* mobile: the menu button is always visible on top */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="vos-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 cursor-pointer place-items-center rounded-full text-[#374151] transition-colors hover:bg-[rgba(15,23,42,0.055)] hover:text-[#0a0a0a] md:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* mobile dropdown, anchored to the pill itself */}
        {open && (
          <div
            id="vos-mobile-menu"
            className="vos-shadow-lift absolute inset-x-0 top-[calc(100%+10px)] rounded-[26px] bg-white/95 p-3 backdrop-blur-xl md:hidden"
          >
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-[#1f2937] transition-colors hover:bg-[#f2f6fd] hover:text-[#0a0a0a]"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/research/pricing"
              onClick={() => setOpen(false)}
              className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-[#1f2937] transition-colors hover:bg-[#f2f6fd] hover:text-[#0a0a0a]"
            >
              Pricing
            </Link>
            <div className="my-2 h-px bg-[#eef1f5]" />
            <button
              onClick={() => {
                setOpen(false);
                onNavigate("login");
              }}
              className="block w-full cursor-pointer rounded-2xl px-4 py-3 text-left text-[15px] font-medium text-[#1f2937] transition-colors hover:bg-[#f2f6fd] hover:text-[#0a0a0a] sm:hidden"
            >
              Log in
            </button>
            <button
              onClick={() => {
                setOpen(false);
                onNavigate(signedIn ? "app" : "signup");
              }}
              className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#126FF6] text-[15px] font-semibold text-white"
            >
              {signedIn ? "Open workspace" : "Start free trial"}
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
