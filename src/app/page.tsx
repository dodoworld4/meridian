import { MeridianMark } from "@/components/meridian/landing/logo";
import dynamicImport from "next/dynamic";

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
        <MeridianMark size={40} />
        <span className="mono-label">Meridian</span>
        <div className="h-px w-32 overflow-hidden rounded-full bg-line">
          <div className="shimmer h-full w-full" />
        </div>
      </div>
    </div>
  ),
});

export default function Page() {
  return <MeridianRoot />;
}
