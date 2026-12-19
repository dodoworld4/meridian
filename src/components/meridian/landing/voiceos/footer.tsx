import { Mail } from "lucide-react";
import { LogoMark } from "./ui";

function LinkedInIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.55V9h3.57v11.45z" />
    </svg>
  );
}

function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41z" />
    </svg>
  );
}

type NavTarget = "pricing" | "login" | "signup" | "app";

type FooterLink = {
  label: string;
  href?: string;
  target?: NavTarget;
};

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Overview", href: "/research/product" },
      { label: "How it works", href: "/research/method" },
      { label: "Managed research", href: "/research/managed" },
      { label: "Pricing", href: "/research/pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#top" },
      { label: "Contact sales", href: "mailto:dodoworld04@gmail.com" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Sample workspace", target: "app" },
      { label: "FAQ", href: "/research/faq" },
      { label: "Connect ChatGPT", href: "/connect/chatgpt" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of use", href: "/terms" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Security", href: "/security" },
    ],
  },
];

export default function Footer({
  onNavigate,
}: {
  onNavigate: (view: NavTarget) => void;
}) {
  return (
    <footer className="px-3 pb-0 sm:px-4">
      <div className="rounded-t-[44px] bg-[#F4F1E8] px-6 pb-8 pt-14 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#131512]">
                {col.title}
              </h4>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.target ? (
                      <button
                        onClick={() => onNavigate(l.target as NavTarget)}
                        className="cursor-pointer text-[14px] text-[#5f6660] transition-colors hover:text-[#131512]"
                      >
                        {l.label}
                      </button>
                    ) : (
                      <a
                        href={l.href}
                        className="text-[14px] text-[#5f6660] transition-colors hover:text-[#131512]"
                      >
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* giant watermark wordmark */}
        <div
          aria-hidden="true"
          className="vos-watermark mt-14 text-center font-mono text-[clamp(72px,17vw,260px)] font-medium"
        >
          meridian
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e2dfd2] py-6">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[12px] text-[#6f756e]">
              Copyright © 2026 Meridian. All rights reserved.
            </p>
            <span className="rounded-full border border-[#dcd9cc] bg-white px-2.5 py-0.5 font-mono text-[10.5px] text-[#6f756e]">
              workspace v2.7
            </span>
            <a
              href="/security"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dcd9cc] bg-white px-2.5 py-0.5 font-mono text-[10.5px] text-[#6f756e] transition-colors hover:text-[#131512]"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute h-full w-full animate-ping rounded-full bg-[#12b76a] opacity-60" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-[#12b76a]" />
              </span>
              operational
            </a>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#top"
              aria-label="LinkedIn"
              className="grid h-9 w-9 place-items-center rounded-xl bg-[#e9e6da] text-[#5f6660] transition-colors hover:bg-[#e0ddce] hover:text-[#131512]"
            >
              <LinkedInIcon />
            </a>
            <a
              href="mailto:dodoworld04@gmail.com"
              aria-label="Email"
              className="grid h-9 w-9 place-items-center rounded-xl bg-[#e9e6da] text-[#5f6660] transition-colors hover:bg-[#e0ddce] hover:text-[#131512]"
            >
              <Mail size={16} />
            </a>
            <a
              href="#top"
              aria-label="X"
              className="grid h-9 w-9 place-items-center rounded-xl bg-[#e9e6da] text-[#5f6660] transition-colors hover:bg-[#e0ddce] hover:text-[#131512]"
            >
              <XIcon />
            </a>
          </div>
        </div>
      </div>
      </div>
    </footer>
  );
}
