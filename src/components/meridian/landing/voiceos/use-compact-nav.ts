"use client";

import { useEffect, useState } from "react";

export function useCompactNav() {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const update = () => setCompact((current) => window.scrollY > (current ? 32 : 64));
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return compact;
}
