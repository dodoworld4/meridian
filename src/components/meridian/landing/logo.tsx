import { cn } from "@/lib/utils";

export function MeridianMark({
  className,
  size = 24,
  animated = false,
  reversed = false,
}: {
  className?: string;
  size?: number;
  animated?: boolean;
  reversed?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", animated && "m-mark-anim", className)}
    >
      <path fill={reversed ? "#fff" : "#126FF6"} d="M4 24 17 14 26.5 22 44 8v7.5L22 33.5l-7.3-6.3V40H4ZM44 23.5V40H33v-7.5l-6.8 6.3-2.7-2.5Z" />
    </svg>
  );
}

export function MeridianWordmark({ className }: { className?: string }) {
  return <span className={cn("font-bold leading-none tracking-[-0.035em]", className)}>Meridian</span>;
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
      {!markOnly && <MeridianWordmark className="text-[17px] text-ink" />}
    </span>
  );
}
