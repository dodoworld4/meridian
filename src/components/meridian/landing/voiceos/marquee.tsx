"use client";

/*
 * Marquee — bra-ko-style auto-scrolling band between sections.
 * Big mono type, hairline borders, duplicated track for a seamless loop.
 * Pure CSS animation (vos-marquee), pauses on hover and under reduced motion.
 */

const ITEMS = [
  "Know who to call",
  "Source-linked briefs",
  "Ranked by buying signals",
  "Draft first email included",
  "100% sourced claims",
  "0 auto-sent emails",
];

export function MarqueeBand() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div
      aria-hidden="true"
      data-cursor="drag"
      className="vos-marquee overflow-hidden border-y border-[#eef1f5] bg-[#fbfcfe] py-6"
    >
      <div className="vos-marquee-track flex w-max items-center gap-10 pr-10">
        {row.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="flex items-center gap-10 whitespace-nowrap font-mono text-[clamp(15px,2vw,22px)] font-medium uppercase tracking-[0.12em] text-[#374151]"
          >
            {item}
            <span className="inline-block h-[7px] w-[7px] rotate-45 bg-[#126FF6]/50" />
          </span>
        ))}
      </div>
    </div>
  );
}
