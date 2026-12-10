import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Meridian mark v6 — "The Found Point".
 * Two arches form a lowercase m; the shared centre stroke is the meridian
 * line, and the violet point above it is the prospect Meridian located.
 * - `animated` draws the strokes in once and lets the point breathe
 *   (disabled under prefers-reduced-motion in globals.css).
 * - Strokes use currentColor so the mark works on light and dark grounds.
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
  const gid = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", animated && "m-mark-anim", className)}
    >
      <defs>
        <linearGradient id={`mg${gid}`} x1="8" y1="12" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#d9ccf5" />
          <stop offset="1" stopColor="#8b5fc9" />
        </linearGradient>
      </defs>
      <path
        className="m-mark-stroke"
        d="M9 39V24a7.5 7.5 0 0 1 15 0v15M24 24a7.5 7.5 0 0 1 15 0v15"
        stroke={`url(#mg${gid})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
      />
      <circle className="m-mark-dot" cx="24" cy="9" r="3.4" fill="#8b5fc9" />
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
      <MeridianMark size={size} />
      {!markOnly ? (
        <span className="text-[17px] font-semibold leading-none tracking-[-0.03em] text-ink">
          meridian
        </span>
      ) : null}
    </span>
  );
}
