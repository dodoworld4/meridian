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
    <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-4">
      {/* data-compact flips on scroll: the pill narrows, drops a few pixels
          of height and the backdrop blur deepens (see voiceos.css). */}
      <nav
        data-compact={compact}
        className="vos-glass-pill relative flex h-[60px] w-full max-w-[1400px] items-center justify-between rounded-[18px] py-2 pl-5 pr-2"
      >
        <div className="flex items-center">
          <Logo />

          {/* links sit next to the logo, Clay-style */}
          <div className="ml-4 hidden items-center gap-0.5 md:flex">
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                className="vos-nav-link text-[14px] font-medium text-[#3f4340] transition-colors hover:text-[#131512]"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => onNavigate("login")}
            className="vos-nav-link hidden cursor-pointer text-[14px] font-medium text-[#3f4340] transition-colors hover:text-[#131512] sm:block"
          >
            Log in
          </button>
          <button
            onClick={() => onNavigate(signedIn ? "app" : "signup")}
            className="inline-flex h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-[#131512] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(19,21,18,0.28)]"
          >
            Start free trial
          </button>

          {/* mobile: the menu button is always visible on top */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="vos-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 cursor-pointer place-items-center rounded-full text-[#3f4340] transition-colors hover:bg-[rgba(19,21,18,0.06)] hover:text-[#131512] md:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* mobile dropdown, frosted to match the pill */}
        {open && (
          <div
            id="vos-mobile-menu"
            className="vos-shadow-lift absolute inset-x-0 top-[calc(100%+10px)] rounded-[26px] border border-white/70 bg-white/85 p-3 backdrop-blur-2xl md:hidden"
          >
            {links.map((l) => (
              <Link
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block rounded-2xl px-4 py-3 text-[15px] font-medium text-[#3f4340] transition-colors hover:bg-[rgba(19,21,18,0.05)] hover:text-[#131512]"
              >
                {l.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-[#eceade]" />
            <button
              onClick={() => {
                setOpen(false);
                onNavigate("login");
              }}
              className="block w-full cursor-pointer rounded-2xl px-4 py-3 text-left text-[15px] font-medium text-[#3f4340] transition-colors hover:bg-[rgba(19,21,18,0.05)] hover:text-[#131512] sm:hidden"
            >
              Log in
            </button>
            <button
              onClick={() => {
                setOpen(false);
                onNavigate(signedIn ? "app" : "signup");
              }}
              className="mt-1 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#131512] text-[15px] font-medium text-white"
            >
              {signedIn ? "Open workspace" : "Start free trial"}
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
