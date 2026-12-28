"use client";

import { useId, useState } from "react";
import { ChartSpline } from "lucide-react";

export function WeeklyActivity({ days }: { days: { day: string; count: number }[] }) {
  const id = useId().replaceAll(":", "");
  const [index, setIndex] = useState<number | null>(null);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const peak = Math.max(1, ...days.map(d => d.count));
  const points = days.map((d, i) => ({
    x: 12 + (i * 336) / Math.max(1, days.length - 1),
    y: 99 - (d.count / peak) * 85,
  }));
  const line = points.map(({ x, y }, i) => {
    if (!i) return `M${x} ${y}`;
    const prev = points[i - 1];
    const mid = (prev.x + x) / 2;
    return `C${mid} ${prev.y} ${mid} ${y} ${x} ${y}`;
  }).join(" ");
  const active = index === null ? null : days[index];
  const selected = active ? index! : days.length - 1;

  return (
    <div className="weekly-activity ws-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 ws-section-title">
            <ChartSpline size={15} className="text-gold" aria-hidden />
            Leads added
          </h3>
          <p className="mt-0.5 text-[11px] text-inkfaint">
            {active ? active.day : "Last 7 days"}
          </p>
        </div>
        <span className="rounded-full border border-line bg-bgbg px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-ink">
          {active?.count ?? total}
        </span>
      </div>
      {days.length > 0 && <div className="weekly-plot">
        <svg viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".24" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[14, 42, 70, 99].map(y => <path key={y} d={`M0 ${y}H360`} stroke="var(--line)" strokeDasharray="3 4" />)}
          <path d={line + " L348 108 H12Z"} fill={`url(#${id})`} />
          <path className="weekly-trace" d={line} fill="none" stroke="currentColor" strokeWidth="2.4" pathLength="1" vectorEffect="non-scaling-stroke" />
          <path d={`M${points[selected].x} 0V105`} stroke="currentColor" strokeDasharray="3 3" opacity=".52" />
        </svg>
        <span className="weekly-point" style={{left: points[selected].x / 3.6 + "%", top: points[selected].y / 1.1 + "%"}} />
        <input type="range" min={0} max={days.length - 1} value={selected}
          aria-label="Explore leads added by day" aria-valuetext={days[selected].day + ", " + days[selected].count + " leads"}
          onChange={event => setIndex(Number(event.target.value))} onFocus={() => setIndex(selected)} onBlur={() => setIndex(null)}
          onPointerMove={event => {
            if (event.pointerType !== "mouse") return;
            const box = event.currentTarget.getBoundingClientRect();
            setIndex(Math.round(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (days.length - 1)));
          }}
          onPointerLeave={event => { if (!event.currentTarget.matches(":focus")) setIndex(null); }} />
      </div>}
      <div aria-hidden="true" className="flex justify-between text-xs text-inkfaint">{days.map((day, i) =>
        <span className={selected === i ? "font-semibold text-gold" : ""} key={i}>{day.day.slice(0, 2)}</span>
      )}</div>
      {total === 0 && <p className="mt-2 text-xs text-inkmuted">No leads added this week.</p>}
    </div>
  );
}
