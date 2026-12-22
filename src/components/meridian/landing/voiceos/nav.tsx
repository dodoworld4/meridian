"use client";

import { MeridianMenuBar } from "./menu-bar";

/* Landing sits on the near-black Light Warp hero, so the bar starts light-on-dark. */
export default function Nav({
  signedIn,
  onNavigate,
}: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return <MeridianMenuBar tone="dark" signedIn={signedIn} onNavigate={onNavigate} />;
}
