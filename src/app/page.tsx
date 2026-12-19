import MeridianRoot from "@/components/meridian/meridian-root";
import type { Metadata } from "next";

/* Landing-only metadata: the redesigned VoiceOS-style page keeps its own
   tagline while every other route inherits the root layout metadata. */
export const metadata: Metadata = {
  title: "Meridian — Know who to call. And why.",
  description:
    "AI prospect research for outbound teams. Describe the buyer you need, get researched briefs with the source behind every claim, and turn real buying signals into a personal first email.",
};

/* Rendered directly — no dynamic-import splash screen on first paint. */
export default function Page() {
  return <MeridianRoot />;
}
