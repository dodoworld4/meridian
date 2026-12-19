"use client";

import Link from "next/link";
import { Logo } from "./ui";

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
  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav className="vos-glass-pill flex h-14 w-full max-w-4xl items-center justify-between rounded-full pl-6 pr-2">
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

        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate("login")}
            className="vos-nav-link hidden cursor-pointer text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a] sm:block"
          >
            Log in
          </button>
          <button
            onClick={() => onNavigate(signedIn ? "app" : "signup")}
            className="inline-flex h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
          >
            Start free trial
          </button>
        </div>
      </nav>
    </header>
  );
}
