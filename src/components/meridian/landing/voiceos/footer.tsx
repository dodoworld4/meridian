import Link from "next/link";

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
    title: "Company",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "FAQ", href: "/research/faq" },
      { label: "Connect ChatGPT", href: "/connect/chatgpt" },
      { label: "Sample workspace", href: "/#/app/prospects", target: "app" },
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
  onNavigate: (view: NavTarget) => void;
}) {
  return (
    <footer className="overflow-hidden px-6 pt-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-mono text-[15px] font-medium text-[#0a0a0a]">
                {col.title}
              </h4>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.target ? (
                      <button
                        onClick={() => onNavigate(l.target as NavTarget)}
                        className="cursor-pointer font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
                      >
                        {l.label}
                      </button>
                    ) : (
                      <Link
                        href={l.href}
                        className="font-mono text-[13.5px] text-[#4b5563] transition-colors hover:text-[#0a0a0a]"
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

        {/* giant watermark wordmark */}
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
