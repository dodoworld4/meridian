"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Loader2, TrendingUp, Flame, Sun, Snowflake, CircleDashed, PhoneCall, CheckCircle2, Archive, Sparkles, Mail, CalendarCheck, ArrowUpRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EvidenceText } from "@/components/meridian/evidence-text";
import type { ResearchBrief } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ---------------- Numeric score chip ---------------- */

/**
 * Compact numeric fit score (0-100). 85+ amber heat ring, 65-84 cobalt, <65 muted.
 * Shown next to the tier badge in tables and the lead drawer.
 */
export function ScoreChip({ score, className }: { score: number; className?: string }) {
  const researched = score > 0;
  const style = researched
    ? score >= 85
      ? "border-[var(--heat-line)] bg-[var(--heat-soft)] text-[var(--heat)]"
      : score >= 65
        ? "border-goldline bg-goldsoft text-gold2"
        : "border-line bg-bgbg text-inkmuted"
    : "border-line bg-bgbg text-inkfaint";
  return (
    <span
      title={researched ? `Fit score ${score}/100` : "Not researched yet"}
      className={cn(
        "inline-flex h-5 min-w-[30px] items-center justify-center gap-1 rounded-[5px] border px-1.5 font-mono text-[10.5px] font-semibold tabular-nums",
        style,
        className
      )}
    >
      {researched ? score : "—"}
    </span>
  );
}

/* ---------------- Tier badge ---------------- */

export function TierBadge({ tier, className }: { tier: string; className?: string }) {
  const map: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
    hot: { label: "Hot", icon: <Flame className="h-3 w-3" />, cls: "bg-[var(--heat-soft)] text-[var(--heat)] border-[var(--heat-line)]" },
    warm: { label: "Warm", icon: <Sun className="h-3 w-3" />, cls: "bg-ink/5 text-inkmuted border-line2" },
    cold: { label: "Cold", icon: <Snowflake className="h-3 w-3" />, cls: "bg-ink/5 text-inkfaint border-line" },
    pending: { label: "Pending", icon: <CircleDashed className="h-3 w-3" />, cls: "bg-ink/5 text-inkfaint border-line" },
  };
  const t = map[tier] || map.pending;
  return (
    <Badge variant="outline" className={cn("gap-1.5 rounded-md font-medium text-[10.5px] normal-case tracking-normal", t.cls, className)}>
      {t.icon}
      {t.label}
    </Badge>
  );
}

/* ---------------- Status badge ---------------- */

const STATUS_META: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  new: { label: "New", cls: "border-line text-inkfaint bg-ink/5", icon: <Sparkles className="h-3 w-3" /> },
  researching: { label: "Researching", cls: "border-goldline text-gold bg-goldsoft", icon: <Loader2 className="h-3 w-3 animate-spin" /> },
  researched: { label: "Researched", cls: "border-line2 text-ink bg-ink/5", icon: <CheckCircle2 className="h-3 w-3" /> },
  contacted: { label: "Contacted", cls: "border-line2 text-ink bg-ink/5", icon: <PhoneCall className="h-3 w-3" /> },
  qualified: { label: "Qualified", cls: "border-goldline text-gold bg-goldsoft", icon: <CheckCircle2 className="h-3 w-3" /> },
  meeting: { label: "Meeting", cls: "border-lime/40 bg-limesoft text-gold", icon: <CalendarCheck className="h-3 w-3" /> },
  archived: { label: "Archived", cls: "border-line text-inkfaint bg-ink/5", icon: <Archive className="h-3 w-3" /> },
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS_META[status] || STATUS_META.new;
  return (
    <Badge variant="outline" className={cn("gap-1.5 rounded-md font-medium text-[10.5px] normal-case tracking-normal", s.cls, className)}>
      {s.icon}
      {s.label}
    </Badge>
  );
}

/* ---------------- Score ring ---------------- */

export function ScoreRing({ score, size = 44 }: { score: number; size?: number }) {
  const researched = score > 0;
  const color =
    score >= 85
      ? "var(--heat)"
      : score >= 65
        ? "color-mix(in srgb, var(--gold) 55%, transparent)"
        : score > 0
          ? "var(--inkmuted)"
          : "var(--line2)";
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const pct = researched ? Math.max(score, 4) / 100 : 0;
  return (
    <div className="relative flex-none" style={{ width: size, height: size }} aria-label={researched ? `Priority score ${score}` : "Not researched"}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
        {researched && (
          <circle className="priority-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={cn("font-mono text-[11px] font-medium", researched ? "text-ink" : "text-inkfaint")}>{researched ? score : "—"}</span>
      </div>
    </div>
  );
}

/* ---------------- Stat card ---------------- */

export function StatCard({
  label,
  value,
  sub,
  accent,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className={cn("glass flex flex-col p-4", accent && "border-[var(--heat-line)] bg-[linear-gradient(180deg,#fffdf7_0%,#ffffff_70%)]")}>
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label truncate">{label}</span>
        {icon && (
          <span className={cn("grid size-6 flex-none place-items-center rounded-md border", accent ? "border-[var(--heat-line)] bg-[var(--heat-soft)] text-[var(--heat)]" : "border-line bg-bgbg text-inkmuted")}>
            {icon}
          </span>
        )}
      </div>
      <div className={cn("mt-2.5 text-[24px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink", accent && "text-[var(--heat)]")}>{value}</div>
      {sub && <div className="mt-2 text-[11.5px] leading-snug text-inkfaint">{sub}</div>}
    </div>
  );
}

/* ---------------- Usage bar ---------------- */

export function UsageBar({ used, limit, label, countLabel }: { used: number; limit: number; label: string; countLabel?: string }) {
  const unlimited = limit >= 999;
  const pct = unlimited ? Math.min(used > 0 ? 18 : 0, 100) : Math.min((used / Math.max(limit, 1)) * 100, 100);
  const nearLimit = !unlimited && pct > 90;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-medium text-inkmuted">{label}</span>
        <span className="flex-none font-mono text-[11px] font-semibold tabular-nums text-ink">
          {used}
          <span className="font-normal text-inkfaint"> / {unlimited ? "∞" : limit}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/[0.08]">
        <div
          className={cn("h-full rounded-full transition-all", nearLimit ? "bg-destructive" : "bg-gold")}
          style={{ width: `${Math.max(pct, used > 0 ? 4 : 0)}%` }}
        />
      </div>
      {countLabel && (
        <p className="mt-1 truncate text-[10.5px] text-inkfaint">
          {unlimited ? `Unlimited ${countLabel}` : `${Math.max(limit - used, 0)} remaining · ${countLabel}`}
        </p>
      )}
    </div>
  );
}

/* ---------------- Copy button ---------------- */

export function CopyButton({ text, label, onCopied }: { text: string; label?: string; onCopied?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : `Copy ${label || "text"}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          onCopied?.();
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard unavailable */
        }
      }}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-[11px] text-inkmuted transition-colors hover:border-line2 hover:text-ink focus-visible:outline-2 focus-visible:outline-ring"
    >
      {copied ? <Check className="h-3 w-3 text-gold" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/* ---------------- Source chip ---------------- */

export function SourceChip({ source }: { source: string }) {
  const labels: Record<string, string> = { ai: "AI Web", csv: "CSV", apollo: "Apollo", lusha: "Lusha", manual: "Manual" };
  return (
    <Badge variant="outline" className="rounded-md border-line bg-transparent font-medium text-[10.5px] normal-case tracking-normal text-inkfaint">
      {labels[source] || source}
    </Badge>
  );
}

/* ---------------- Public-email chip ---------------- */

/**
 * Parses the sourcing note ("Public email found via crunchbase.com") and returns
 * the bare source host, or null when absent. Deliberately conservative — a failed
 * parse just means no host is shown.
 */
export function publicEmailSource(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const match = notes.match(/Public email found via\s+(.+?)\s*(?:\u2014|$)/i);
  if (!match) return null;
  const host = match[1].trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!host) return null;
  return host.length > 48 ? `${host.slice(0, 45)}...` : host;
}

/**
 * Tiny evergreen chip advertising that the lead's email address was found
 * publicly on the web during sourcing. Compact enough for table meta rows.
 */
export function PublicEmailChip({ sourceHost, className }: { sourceHost?: string | null; className?: string }) {
  return (
    <span
      title={`Email found publicly on the web during sourcing${sourceHost ? ` \u2014 source: ${sourceHost}` : ""}`}
      className={cn(
        "inline-flex h-5 max-w-full items-center gap-1 whitespace-nowrap rounded-md border border-goldline bg-goldsoft px-1.5 text-[10px] font-medium text-gold2",
        className
      )}
    >
      <Mail className="h-3 w-3 flex-none" aria-hidden />
      <span>Public email</span>
      {sourceHost && <span className="max-w-[140px] truncate normal-case tracking-normal text-inkfaint">&middot; {sourceHost}</span>}
    </span>
  );
}

/* ---------------- Empty state ---------------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line2 bg-panel px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-goldline bg-goldsoft text-gold">{icon}</div>
      <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-inkmuted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------------- Spinner ---------------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
}

/* ---------------- Priority hint ---------------- */

export function PriorityHint({ brief }: { brief: string | null }) {
  const whyCallNow = useMemo(() => {
    if (!brief) return null;
    try {
      const parsed = JSON.parse(brief) as { whyCallNow?: string };
      return parsed.whyCallNow || null;
    } catch {
      return null;
    }
  }, [brief]);
  if (!whyCallNow) return null;
  return (
    <p className="mt-1.5 line-clamp-2 border-l-2 border-goldline pl-2.5 text-xs leading-relaxed text-inkmuted">
      <TrendingUp className="mr-1.5 inline h-3 w-3 text-gold" />
      {whyCallNow}
    </p>
  );
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

/* ---------------- ICP requirement check ---------------- */

/**
 * Result of the independent public-source check of the prospect's company
 * against the campaign's hard requirement (for example employee range).
 */
export function ConstraintCheckNote({ check }: { check: NonNullable<ResearchBrief["constraintCheck"]> }) {
  const verified = Boolean(check.verified);
  const reasons = (check.reasons || []).filter(Boolean);
  const sources = (check.sources || []).filter((source) => /^https?:\/\//i.test(source.url));
  return (
    <div role="note" className={cn("rounded-lg border p-3 text-sm", verified ? "border-line bg-bg2" : "border-goldline bg-goldsoft")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-gold">
        {verified ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> : <ShieldAlert className="h-3.5 w-3.5" aria-hidden />}
        {verified ? "Company requirement verified against your ICP" : "Company requirement not verified against your ICP"}
      </p>
      {!verified && reasons.length > 0 && (
        <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed text-inkmuted">
          {reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      )}
      {sources.map((source) => (
        <div key={source.url} className="mt-2 border-l-2 border-goldline pl-3">
          <EvidenceText>{source.quote}</EvidenceText>
          <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 pb-1 text-xs font-medium text-gold underline underline-offset-4">
            {source.title || "Source"} <ArrowUpRight size={12} aria-hidden />
          </a>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Live badge ---------------- */

/**
 * Compact "new"/activity chip with a pulsing dot — the HorizonX
 * "Most popular" badge language, wired to the workspace gold tokens.
 */
export function LiveBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded bg-goldsoft px-1.5 py-px text-[10px] font-medium text-gold2",
        className,
      )}
    >
      <span aria-hidden className="hx-live-dot" />
      {children}
    </span>
  );
}
