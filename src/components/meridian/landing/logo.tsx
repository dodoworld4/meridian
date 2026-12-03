import { cn } from "@/lib/utils";

/**
 * Meridian mark v5 — "The Intent Globe" (Meridian edition).
 * Meridian lines exist to locate a point on a sphere — exactly what the
 * product does for sales teams. The mark is a tilted wireframe globe in
 * soft lilac strokes on the warm black ground, with a luminous satellite
 * circling it: the qualified prospect Meridian just found.
 *
 * - `animated` orbits the satellite and pulses its glow (paused under
 *   prefers-reduced-motion via the .logo-orbit / .glow-pulse guards in
 *   globals.css).
 * - The static satellite sits at 45 degrees so the mark stays recognizable
 *   at favicon/sidebar sizes.
 * - Strokes use currentColor / tokens, so the mark sits natively on the
 *   dark royal ground of both the site and the tool.
 */
export function MeridianMark({
  className,
  size = 24,
  animated = true,
}: {
  className?: string;
  size?: number;
  animated?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {/* tilted wireframe sphere */}
      <g
        transform="rotate(-18 24 24)"
        stroke="currentColor"
        fill="none"
        strokeLinecap="round"
        className="text-gold"
      >
        <circle cx="24" cy="24" r="19.5" strokeWidth="2.4" />
        <ellipse cx="24" cy="24" rx="8.8" ry="19.5" strokeWidth="1.8" opacity="0.8" className="text-gold2" />
        <ellipse cx="24" cy="24" rx="19.5" ry="8.8" strokeWidth="1.4" opacity="0.55" className="text-gold2" />
      </g>
      {/* signal satellite — the prospect, found */}
      {animated ? (
        <g className="logo-orbit">
          <circle cx="24" cy="1.8" r="2.3" fill="var(--gold)" className="glow-pulse" />
        </g>
      ) : (
        <circle cx="40" cy="8" r="2.3" fill="var(--gold)" />
      )}
    </svg>
  );
}

export function MeridianLogo({
  className,
  markOnly = false,
  size = 22,
}: {
  className?: string;
  markOnly?: boolean;
  size?: number;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative inline-flex items-center justify-center">
        <MeridianMark size={size} className="text-gold" />
        <span
          className="pointer-events-none absolute inset-[-6px] rounded-full opacity-60"
          style={{
            background: "radial-gradient(closest-side, rgba(139,92,246,0.22), transparent 72%)",
          }}
          aria-hidden
        />
      </span>
      {!markOnly ? (
        <span className="text-[17px] font-semibold leading-none tracking-[-0.02em] text-ink">
          Meridian
        </span>
      ) : null}
    </span>
  );
}
