"use client";

import { MeridianMenuBar } from "./menu-bar";

/* Landing sits on the near-black Light Warp hero, so the bar starts light-on-dark.
   Pages on a white background pass tone="light". */
export default function Nav({
  signedIn,
  onNavigate,
  tone = "light",
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
  tone?: "dark" | "light";
}) {
  return <MeridianMenuBar tone={tone} signedIn={signedIn} onNavigate={onNavigate} />;
}
