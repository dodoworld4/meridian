"use client";

/*
 * Footer — dark forest closing band (Bambuk style): mono column labels,
 * everink links with lime hover, and the giant outlined "MERIDIAN" wordmark.
 */

import { Linkedin, Twitter, Youtube } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MeridianLogo } from "./logo";
import { GiantWordmark } from "./premium";
import { focusRing } from "./sections";

type FooterNavigate = (v: "pricing" | "login" | "signup" | "app") => void;

const colLabel =
  "font-mono text-[10px] uppercase tracking-[0.26em] text-evermuted";

function FooterItem({ children }: { children: ReactNode }) {
  return <li className="flex items-center">{children}</li>;
}

function FooterLink({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      className={cn(
        "underline-draw rounded-sm text-[13.5px] text-everink/70 transition-colors duration-200 hover:text-lime",
        focusRing,
      )}
    >
      {label}
    </a>
  );
}

function FooterAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "underline-draw rounded-sm text-left text-[13.5px] text-everink/70 transition-colors duration-200 hover:text-lime",
        focusRing,
      )}
    >
      {label}
    </button>
  );
}

function FooterSoon({ label }: { label: string }) {
  return (
    <span title="Coming soon" className="cursor-default text-[13.5px] text-everink/40">
      {label}
    </span>
  );
}

export function Footer({ onNavigate }: { onNavigate: FooterNavigate }) {
  const year = new Date().getFullYear();

  const socials = [
    { label: "Meridian on LinkedIn", icon: Linkedin },
    { label: "Meridian on X (Twitter)", icon: Twitter },
    { label: "Meridian on YouTube", icon: Youtube },
  ];

  return (
    <footer className="relative mt-auto overflow-hidden bg-everbg text-everink">
      <span className="holo-line absolute inset-x-0 top-0" aria-hidden />
      {/* ambient glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[380px] w-[720px] -translate-x-1/2 rounded-full opacity-50"
        style={{
          background: "radial-gradient(closest-side, rgba(64,116,76,0.18), transparent 75%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto w-full max-w-[1180px] px-6 pb-10 pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1fr]">
          {/* brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <MeridianLogo className="[&_svg]:text-lime [&_span:last-child]:text-everink" />
            <p className="mt-4 max-w-[300px] text-[13.5px] leading-relaxed text-evermuted">
              An AI outbound-sales workforce for B2B teams — prospecting, research and
              intent-based outreach in one layer.
            </p>
            <p className={cn(colLabel, "mt-6")}>
              © {year} Meridian Labs. All rights reserved.
            </p>
            <p className="mt-2 text-[12.5px] text-evermuted/70">
              Built for teams who&rsquo;d rather sell than research.
            </p>
          </div>

          {/* product */}
          <nav aria-label="Product">
            <p className={colLabel}>Product</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              <FooterItem>
                <FooterLink label="How it works" href="#workflow" />
              </FooterItem>
              <FooterItem>
                <FooterLink label="Features" href="#features" />
              </FooterItem>
              <FooterItem>
                <FooterAction label="Pricing" onClick={() => onNavigate("pricing")} />
              </FooterItem>
              <FooterItem>
                <FooterAction label="Sign up" onClick={() => onNavigate("signup")} />
              </FooterItem>
              <FooterItem>
                <FooterAction label="Login" onClick={() => onNavigate("login")} />
              </FooterItem>
            </ul>
          </nav>

          {/* company */}
          <div>
            <p className={colLabel}>Company</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {["About", "Careers", "Contact"].map((label) => (
                <FooterItem key={label}>
                  <FooterSoon label={label} />
                </FooterItem>
              ))}
            </ul>
          </div>

          {/* resources */}
          <div>
            <p className={colLabel}>Resources</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              <FooterItem>
                <FooterSoon label="Blog" />
              </FooterItem>
              <FooterItem>
                <FooterSoon label="Docs" />
              </FooterItem>
              <FooterItem>
                <FooterLink label="Security" href="#security" />
              </FooterItem>
              <FooterItem>
                <FooterLink label="FAQ" href="#faq" />
              </FooterItem>
            </ul>
          </div>

          {/* legal */}
          <div>
            <p className={colLabel}>Legal</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {["Privacy", "Terms"].map((label) => (
                <FooterItem key={label}>
                  <FooterSoon label={label} />
                </FooterItem>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-everline pt-6 sm:flex-row">
          <div className="flex items-center gap-2">
            {socials.map((s) => (
              <button
                key={s.label}
                type="button"
                aria-label={s.label}
                title="Coming soon"
                className={cn(
                  "inline-flex size-9 items-center justify-center rounded-md border border-everline text-everink/70 transition-all duration-200 hover:-translate-y-0.5 hover:border-lime/40 hover:text-lime",
                  focusRing,
                )}
              >
                <s.icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
          <span className="flex items-center gap-2.5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-evermuted">
            <span className="pulse-dot size-1.5 rounded-full bg-mint" aria-hidden />
            All systems operational
          </span>
        </div>

        {/* oversized outlined brand line */}
        <div className="mt-16 select-none">
          <GiantWordmark text="MERIDIAN" tone="ever" />
        </div>
      </div>
    </footer>
  );
}
