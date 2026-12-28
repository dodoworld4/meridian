"use client";

import { MeridianMenuBar } from "./menu-bar";
import Footer from "./footer";

/*
 * Shared chrome for every public page outside the landing:
 * research pages, contact, legal pages, and 404.
 * Matches the calm architectural Linear × Attio system used in
 * the Meridian homepage and logged-in execution workspace.
 */

export function VosSiteNav({ active }: { active?: string }) {
  return <MeridianMenuBar tone="light" active={active} />;
}

export function VosSiteFooter() {
  return <Footer />;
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
    <section className="border-b border-[#e5e7eb] bg-[#f7f7f8] px-5 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-4xl text-center">
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#1d4ed8]">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-[clamp(32px,5.2vw,54px)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#111318]">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-[#4b5563] sm:text-[17.5px]">
          {description}
        </p>
        {children && <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">{children}</div>}
      </div>
    </section>
  );
}
