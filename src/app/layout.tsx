import type { Metadata, Viewport } from "next";
import { DM_Sans, Instrument_Sans, Instrument_Serif, IBM_Plex_Mono, Fraunces, Inter, DM_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";
import "@/components/meridian/landing/voiceos/voiceos.css";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from "@vercel/analytics/next";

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
});

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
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
});

export const metadata: Metadata = {
  title: "Meridian — Know Which Prospects Deserve Your Attention | AI Sales Research",
  description:
    "Meridian helps B2B sales teams research and prioritize prospects from Apollo, Lusha or existing lists, spot buying signals, and prepare relevant sales conversations.",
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
  icons: {
    icon:
      "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2048%2048'%3E%3Crect%20width='48'%20height='48'%20rx='11'%20fill='%230A0514'/%3E%3Cpath%20d='M11%2037V25a6.5%206.5%200%200%201%2013%200v12M24%2025a6.5%206.5%200%200%201%2013%200v12'%20stroke='%23D9CCF5'%20stroke-width='4'%20fill='none'%20stroke-linecap='round'/%3E%3Ccircle%20cx='24'%20cy='11'%20r='3.4'%20fill='%238B5FC9'/%3E%3C/svg%3E",
  },
  openGraph: {
    title: "Meridian — Know which prospects deserve your attention",
    description:
      "Research every prospect, identify buying signals, prioritize the call list and prepare your next sales conversation.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f4",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${instrumentSans.variable} ${instrumentSerif.variable} ${plexMono.variable} ${fraunces.variable} ${inter.variable} ${dmMono.variable}`}
    >
      <body className="antialiased bg-background text-foreground">
        {children}
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
