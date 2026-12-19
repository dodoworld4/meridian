import Link from "next/link";
import { LogoMark } from "./ui";

/*
 * Shared chrome for every page outside the landing:
 * research pages, legal pages and the 404. Same glass pill nav
 * and DM Mono watermark footer as the landing, but every link
 * points at a real route so the site reads as one product.
 */

const siteLinks = [
  { label: "Product", href: "/research/product" },
  { label: "How it works", href: "/research/method" },
  { label: "Pricing", href: "/research/pricing" },
  { label: "FAQ", href: "/research/faq" },
];

export function VosSiteNav({ active }: { active?: string }) {
  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav className="vos-glass-pill flex h-14 w-full max-w-4xl items-center justify-between rounded-full pl-6 pr-2">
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
                  ? "text-[#126FF6]"
                  : "text-[#374151] hover:text-[#0a0a0a]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/#/login"
            className="hidden text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a] sm:block"
          >
            Log in
          </Link>
          <Link
            href="/#/signup"
            className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
          >
            Start free trial
          </Link>
        </div>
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
        <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-[#126FF6]">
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
