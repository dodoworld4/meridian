import dynamicImport from "next/dynamic";
import { isGoogleConfigured } from "@/lib/google-auth";

const MeridianRoot = dynamicImport(() => import("@/components/meridian/meridian-root"), {
  loading: () => (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bgbg">
      {/* royal breath — the same atmosphere the landing paints */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2"
        style={{
          background: "radial-gradient(closest-side, rgba(95,47,180,0.14), transparent 72%)",
        }}
        aria-hidden
      />
      <div className="flex flex-col items-center gap-4">
        <svg width="36" height="36" viewBox="0 0 48 48" fill="none" aria-hidden className="animate-pulse">
          <g transform="rotate(-18 24 24)" stroke="#f2ede3" fill="none" strokeLinecap="round">
            <circle cx="24" cy="24" r="17.5" strokeWidth="1.6" opacity="0.55" />
            <ellipse cx="24" cy="24" rx="7.9" ry="17.5" strokeWidth="1.6" />
          </g>
          <circle cx="36.2" cy="11.8" r="2.6" fill="#8b5fc9" />
        </svg>
        <span className="mono-label">Meridian</span>
        <div className="h-px w-32 overflow-hidden rounded-full bg-line">
          <div className="shimmer h-full w-full" />
        </div>
      </div>
    </div>
  ),
});

export default function Page() {
  return <MeridianRoot googleEnabled={isGoogleConfigured()} />;
}
