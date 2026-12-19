"use client";

import { motion } from "framer-motion";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";

/* ---------- scroll reveal wrapper ---------- */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -40px 0px" }}
      transition={{ duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Meridian logo mark ---------- */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="8" fill="#126FF6" fillOpacity="0.12" />
      <path
        d="M6.5 20V11.2c0-1.9 1.3-3.2 3-3.2 1.6 0 2.7 1.1 2.7 2.9V20"
        stroke="#126FF6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M12.2 13.5c.5-2.3 1.8-3.5 3.6-3.5 1.9 0 3 1.3 3 3.4V20"
        stroke="#126FF6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <a href="#top" className="flex items-center gap-2.5">
      <LogoMark />
      <span
        className={`text-[19px] font-semibold tracking-tight ${
          dark ? "text-white" : "text-[#131512]"
        }`}
      >
        Meridian
      </span>
    </a>
  );
}

/* ---------- primary pill button (light glass / solid black) ---------- */
export function PillButton({
  children,
  href = "#",
  dark = false,
  className = "",
  onClick,
}: {
  children: ReactNode;
  href?: string;
  dark?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  if (dark) {
    return (
      <button
        onClick={onClick}
        className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#131512] px-6 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(19,21,18,0.28)] ${className}`}
      >
        {children}
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      className={`inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-full bg-white px-7 text-[17px] font-medium text-[#131512] vos-shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_rgba(19,21,18,0.06),0_2px_4px_rgba(19,21,18,0.05),0_16px_36px_-12px_rgba(19,21,18,0.18)] ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- iOS-style toggle ---------- */
export function Toggle({ on = true }: { on?: boolean }) {
  return (
    <span
      className={`relative inline-block h-[26px] w-[46px] shrink-0 rounded-full transition-colors ${
        on ? "vos-toggle-on" : "vos-toggle-off"
      }`}
    >
      <span
        className={`absolute top-[2px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-all ${
          on ? "left-[22px]" : "left-[2px]"
        }`}
      />
    </span>
  );
}

export function LockToggle() {
  return (
    <span className="relative inline-flex h-[30px] w-[52px] items-center rounded-full bg-[#126FF6] pl-[26px]">
      <Lock
        size={12}
        className="absolute left-[9px] text-white"
        strokeWidth={2.5}
      />
      <span className="absolute right-[3px] h-[24px] w-[24px] rounded-full bg-white shadow-sm" />
    </span>
  );
}

/* ---------- dark caption pill with a quoted command ---------- */
export function QuotePill({ text }: { text: string }) {
  return (
    <div className="pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#101820]/85 px-5 py-2.5 text-[15px] italic text-white/95 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
      <span className="mr-1 not-italic text-white/60">&ldquo;</span>
      {text}
      <span className="ml-1 not-italic text-white/60">&rdquo;</span>
    </div>
  );
}

/* ---------- Clay-style eyebrow pill with stacked-pill decoration ---------- */
const EYEBROW_TONES = {
  blue: "bg-[#126FF6] text-white",
  lime: "bg-[#DDE64F] text-[#2a2f0a]",
  pink: "bg-[#F3B8D6] text-[#5e1f3d]",
  ink: "bg-[#131512] text-white",
  white: "bg-white text-[#131512]",
} as const;

export function Eyebrow({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: keyof typeof EYEBROW_TONES;
}) {
  return (
    <span
      className={`vos-eyebrow inline-flex items-center rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] ${EYEBROW_TONES[tone]}`}
    >
      {children}
    </span>
  );
}
