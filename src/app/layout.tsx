import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { DM_Sans, Instrument_Sans, Instrument_Serif, IBM_Plex_Mono, Fraunces, Inter, DM_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";
import "@/components/meridian/landing/voiceos/voiceos.css";
import "./desk.css";
/* Workspace v4 "light modern" — loaded last so it owns the workspace cascade. */
import "./workspace.css";
import { Toaster } from "@/components/ui/toaster";
import { ogImage, siteDescription, siteName, siteUrl } from "@/lib/site";

/*
 * Meridian type system — the premium, editorial voice.
 *   Fraunces: the display serif (high optical size) that carries every
 *     headline, price and the closing wordmark — the luxury voice of the
 *     brand, set warm and calm rather than loud;
 *   Instrument Sans: the neutral grotesk for body and UI — clean and
 *     quietly confident, never techy;
 *   IBM Plex Mono: hairline micro-labels with wide tracking.
 * The dashboard keeps the Halcyon stack (DM Sans + Instrument Serif).
 */
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  preload: false,
});

/*
 * Halcyon v2 type system — nk.studio's geometric voice leads:
 * DM Sans drives display + body (nk.studio runs DM Sans end to end),
 * Instrument Sans stays as the humanist fallback, IBM Plex Mono keeps
 * the technical micro-labels, Instrument Serif remains for the .si
 * editorial accents.
 */
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  preload: false,
});

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  preload: false,
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  preload: false,
});

/*
 * VoiceOS-style landing stack — Inter stands in for SF Pro on platforms
 * without Apple system fonts; DM Mono carries the footer micro-labels.
 * Both are consumed only inside the scoped .vos landing wrapper.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "Meridian — Know who to call. And why.",
  description: siteDescription,
  applicationName: siteName,
  keywords: [
    "AI sales",
    "SDR tool",
    "prospecting",
    "lead generation",
    "ICP",
    "sales research",
    "outbound sales",
    "B2B sales",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Meridian — Know who to call. And why.",
    description: siteDescription,
    url: "/",
    siteName,
    type: "website",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Meridian — Know who to call. And why.",
    description: siteDescription,
    images: [ogImage.url],
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f4",
  colorScheme: "light",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Every page must render per request so src/proxy.ts's CSP nonce can be
  // stamped on Next.js scripts; prerendered HTML would have no nonce and
  // strict-dynamic would block it.
  await connection();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${instrumentSans.variable} ${instrumentSerif.variable} ${plexMono.variable} ${fraunces.variable} ${inter.variable} ${dmMono.variable}`}
    >
      <body className="antialiased bg-background text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
