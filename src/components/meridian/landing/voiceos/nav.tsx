"use client";

import Link from "next/link";
import { Logo } from "./ui";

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
  return (
    <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-4">
      <nav className="vos-glass-pill flex h-[60px] w-full max-w-[1400px] items-center justify-between rounded-[18px] py-2 pl-5 pr-2">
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
        </div>
      </nav>
    </header>
  );
}
