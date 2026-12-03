"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { MeridianLogo } from "./logo";
import { btnGhost, btnPrimary, focusRing } from "./sections";
import { Magnetic } from "./fx";

type NavValue = "pricing" | "login" | "signup" | "app";

type NavLink =
  | { label: string; kind: "anchor"; href: string }
  | { label: string; kind: "action"; action: NavValue };

const NAV_LINKS: NavLink[] = [
  { label: "Product", kind: "anchor", href: "#features" },
  { label: "Workflow", kind: "anchor", href: "#workflow" },
  { label: "Pricing", kind: "action", action: "pricing" },
  { label: "FAQ", kind: "anchor", href: "#faq" },
  { label: "Waitlist", kind: "anchor", href: "#waitlist" },
];

export function SiteNav({
  onNavigate,
  transparent = false,
}: {
  onNavigate: (v: NavValue) => void;
  transparent?: boolean;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const linkClass = cn(
    "underline-draw rounded-full px-3.5 py-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-inkmuted transition-colors duration-200 hover:text-ink",
    focusRing,
  );

  const close = () => setOpen(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-3.5 sm:pt-4">
      <motion.nav
        aria-label="Main"
        initial={{ y: -28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto flex h-14 w-full max-w-[1080px] items-center justify-between"
      >
        {/* left — circular logo bubble */}
        <a
          href="#top"
          aria-label="Meridian — back to top"
          onClick={close}
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel shadow-[0_10px_30px_-14px_rgba(20,21,26,0.25)] transition-transform duration-200 hover:scale-[1.03]",
            focusRing,
          )}
        >
          <MeridianLogo size={19} markOnly />
        </a>

        {/* center — floating white link pill */}
        <div
          className={cn(
            "absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2 py-1.5 backdrop-blur-xl transition-all duration-300 lg:flex",
            scrolled || open
              ? "border-line bg-panel/85 shadow-[0_14px_40px_-24px_rgba(20,21,26,0.3)]"
              : transparent
                ? "border-transparent bg-panel/40"
                : "border-transparent bg-panel/60",
          )}
        >
          {NAV_LINKS.map((link) =>
            link.kind === "anchor" ? (
              <a key={link.label} href={link.href} className={linkClass}>
                {link.label}
              </a>
            ) : (
              <button
                key={link.label}
                type="button"
                onClick={() => onNavigate(link.action)}
                className={linkClass}
              >
                {link.label}
              </button>
            ),
          )}
        </div>

        {/* right — ghost login + forest pill CTA, mobile hamburger bubble */}
        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 lg:flex">
            <button type="button" onClick={() => onNavigate("login")} className={cn(btnGhost, "rounded-full")}>
              Log in
            </button>
            <Magnetic strength={0.2}>
              <button
                type="button"
                onClick={() => onNavigate("signup")}
                className={cn(btnPrimary, "btn-sheen h-10 rounded-full px-5 text-[13px]")}
              >
                Sign up free
              </button>
            </Magnetic>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className={cn(
              "flex size-11 flex-col items-center justify-center gap-[7px] rounded-full border border-line bg-panel shadow-[0_10px_30px_-14px_rgba(20,21,26,0.25)] transition-colors hover:bg-bg2 lg:hidden",
              focusRing,
            )}
          >
            <span
              className={cn(
                "h-px w-5 bg-ink transition-transform duration-300",
                open && "translate-y-[4px] rotate-45",
              )}
            />
            <span
              className={cn(
                "h-px w-5 bg-ink transition-transform duration-300",
                open && "-translate-y-[4px] -rotate-45",
              )}
            />
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="card-float mx-auto mt-2 w-full max-w-[1080px] lg:hidden"
          >
            <div className="flex w-full flex-col px-4 py-3">
              {NAV_LINKS.map((link) => {
                const inner = cn(
                  "rounded-lg px-3 py-3 text-left text-[14px] text-ink transition-colors hover:bg-ink/[0.05]",
                  focusRing,
                );
                return link.kind === "anchor" ? (
                  <a key={link.label} href={link.href} onClick={close} className={inner}>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.18em]">
                      {link.label}
                    </span>
                  </a>
                ) : (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => {
                      close();
                      onNavigate(link.action);
                    }}
                    className={inner}
                  >
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.18em]">
                      {link.label}
                    </span>
                  </button>
                );
              })}
              <div className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onNavigate("login");
                  }}
                  className={cn(btnGhost, "h-11 w-full rounded-full border border-line2")}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onNavigate("signup");
                  }}
                  className={cn(btnPrimary, "btn-sheen w-full rounded-full")}
                >
                  Sign up free
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
