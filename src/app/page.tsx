import MeridianRoot from "@/components/meridian/meridian-root";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site";

/* Landing-only metadata: the redesigned VoiceOS-style page keeps its own
   tagline while every other route inherits the root layout metadata. */
export const metadata: Metadata = pageMetadata({
  title: "Meridian — Know who to call. And why.",
  path: "/",
});

/* Rendered directly — no dynamic-import splash screen on first paint. */
export default function Page() {
  return <MeridianRoot />;
}
