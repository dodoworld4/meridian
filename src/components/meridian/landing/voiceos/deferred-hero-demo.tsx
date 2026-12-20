"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

function DemoPlaceholder() {
  return <div aria-hidden="true" className="h-10 rounded-t-[22px] border-b border-[#e2e6ec] bg-[#f7f9fc]" />;
}

const HeroDemo = dynamic(() => import("./hero-demo"), { ssr: false, loading: DemoPlaceholder });

export default function DeferredHeroDemo() {
  const host = useRef<HTMLDivElement>(null);
  const [nearViewport, setNearViewport] = useState(false);

  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} data-hero-dashboard className="relative mx-auto min-h-[512px] w-[min(1180px,96vw)] rounded-t-[22px] bg-white/75">
      {nearViewport ? <HeroDemo /> : <DemoPlaceholder />}
    </div>
  );
}
