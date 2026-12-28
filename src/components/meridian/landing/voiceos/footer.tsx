import Link from "next/link";
import { MeridianMark, MeridianWordmark } from "../logo";

type NavTarget = "pricing" | "login" | "signup" | "app";

type FooterLink = {
  label: string;
  href: string;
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
    title: "Resources",
    links: [
      { label: "FAQ", href: "/research/faq" },
      { label: "Connect ChatGPT", href: "/connect/chatgpt" },
      { label: "Sample workspace", href: "/#/app", target: "app" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of use", href: "/terms" },
      { label: "Privacy policy", href: "/privacy" },
    ],
  },
];

export default function Footer({
  onNavigate,
}: {
  onNavigate?: (view: NavTarget) => void;
}) {
  return (
    <footer className="border-t border-[#e5e7eb] bg-[#f7f7f8]">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="max-w-xs">
            <Link href="/" className="inline-flex items-center gap-2">
              <MeridianMark size={19} />
              <MeridianWordmark className="text-[15px] font-semibold tracking-[-0.02em] text-[#111318]" />
            </Link>
            <p className="mt-3 text-[13px] leading-relaxed text-[#6b7280]">
              Source-linked prospect research, prioritized call queues, and draft-first outbound execution for B2B sales teams.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">
                {col.title}
              </h4>
              <ul className="mt-3.5 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.target && onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(l.target as NavTarget)}
                        className="cursor-pointer text-[13px] text-[#4b5563] transition-colors hover:text-[#111318]"
                      >
                        {l.label}
                      </button>
                    ) : (
                      <Link
                        href={l.href}
                        className="text-[13px] text-[#4b5563] transition-colors hover:text-[#111318]"
                      >
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e7eb] pt-6 text-[12px] text-[#6b7280]">
          <p>© 2026 Meridian. All rights reserved.</p>
          <p className="font-mono text-[11px]">Evidence-backed outbound · No auto-sent emails</p>
        </div>
      </div>
    </footer>
  );
}
