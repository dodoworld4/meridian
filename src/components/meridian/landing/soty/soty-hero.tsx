"use client";

/*
 * Meridian hero — the product promise over royal silk.
 *
 * The first screen answers the only question that matters:
 * what does this product do? A serif headline set like a
 * magazine cover, one supporting paragraph, two quiet calls
 * to action. The silk flows behind it from the page-wide
 * ScrollSilk canvas and parts around the cursor — atmosphere,
 * not gimmick. As you scroll on, the headline drifts down and
 * fades like a cover lifting off the page.
 */

import { type ReactNode } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Magnetic, Ticker } from "./soty-fx";

export function SotyHero({ onNavigate, children }: { onNavigate: (v: "signup" | "app") => void; children?: ReactNode }) {


  return (
    <section
      className={`soty relative flex min-h-[100svh] flex-col overflow-hidden text-[var(--soty-paper)]`}
      aria-label="Meridian — know which prospects deserve your attention"
    >
      {/* deep royal pools — light breathing through the silk */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(46% 40% at 50% 42%, rgba(95,47,180,0.14), transparent 70%), radial-gradient(52% 40% at 50% 98%, rgba(69,33,126,0.16), transparent 72%)",
        }}
      />
      {/* soft vignette keeps the edges cinematic */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(6,3,13,0.86) 100%)",
        }}
      />

      {/* headline block */}
      <div
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 pb-6 pt-28 text-center md:px-10"
      >
        <p className="hud mb-10 flex items-center gap-4 text-[var(--soty-mut)]">
          <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
          EVIDENCE-BACKED PROSPECT RESEARCH
          <span className="inline-block h-px w-10 bg-[rgba(198,180,234,0.5)]" aria-hidden />
        </p>

        <h1 className="soty-display text-[clamp(46px,7.6vw,132px)] text-[var(--soty-paper)]">
          <span className="soty-mask" style={{ "--soty-delay": "80ms" } as React.CSSProperties}>
            <span>Know who to contact,</span>
          </span>
          <span className="soty-mask" style={{ "--soty-delay": "220ms" } as React.CSSProperties}>
            <span>
              and <em className="text-[var(--soty-acid)]">why they fit.</em>
            </span>
          </span>
        </h1>

        <p
          className="soty-grotesk mt-10 max-w-[620px] text-balance text-[15px] leading-relaxed text-[var(--soty-mut)] md:text-[17px]"
          style={{ transitionDelay: "400ms" }}
        >
          Get three manually reviewed prospects for your business, with sources you can check and a suggested first message. See the quality before creating an account.
        </p>

        <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row">
          <Magnetic>
            <button
              type="button"
              onClick={() => document.querySelector("#managed-research")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
              className="soty-btn-royal group flex h-14 items-center gap-3 rounded-full px-8 text-[15px] font-medium tracking-[0.01em]"
            >
              Get 3 reviewed prospects free
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
            </button>
          </Magnetic>
          <button
            type="button"
            onClick={() => document.querySelector("#hero-live-search")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
            className="group flex h-14 items-center gap-3 rounded-full border border-[var(--soty-line-d)] px-8 text-[14px] tracking-[0.02em] text-[var(--soty-mut)] transition-colors hover:border-[rgba(198,180,234,0.5)] hover:text-[var(--soty-paper)]"
          >
            Explore live research
            <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
          </button>
        </div>
      </div>

      {children}

      {/* base strip — a quiet list of what ships inside */}
      <div className="relative z-10 border-t border-[var(--soty-line-d)] py-4">
        <Ticker
          items={[
            "AI research briefs",
            "Apollo & Lusha imports",
            "Intent-based emails",
            "Priority ranking",
            "Signals engine",
            "Sales memory",
          ]}
          speed={44}
          separator={
            <span className="mx-6 inline-block size-1 rotate-45 bg-[rgba(198,180,234,0.55)]" aria-hidden />
          }
          itemClassName="hud text-[var(--soty-mut)]"
        />
      </div>
    </section>
  );
}
