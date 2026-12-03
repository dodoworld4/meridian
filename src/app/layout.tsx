import type { Metadata, Viewport } from "next";
import { DM_Sans, Instrument_Sans, Instrument_Serif, IBM_Plex_Mono, Fraunces } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { SpeedInsights } from "@vercel/speed-insights/next";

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

export const metadata: Metadata = {
  title: "Meridian — Turn Your ICP Into Booked Meetings | AI Sales Research Platform",
  description:
    "Meridian is an AI-powered prospecting and sales research platform for B2B teams. Describe your ICP once — get prioritized prospects, deep research briefs, call openers, icebreakers and personalized outreach for every lead.",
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
      "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2048%2048'%3E%3Crect%20width='48'%20height='48'%20rx='11'%20fill='%230A0514'/%3E%3Cg%20transform='rotate(-18%2024%2024)'%20stroke='%23F2EDE3'%20fill='none'%20stroke-linecap='round'%3E%3Ccircle%20cx='24'%20cy='24'%20r='17.5'%20stroke-width='1.6'%20opacity='.55'/%3E%3Cellipse%20cx='24'%20cy='24'%20rx='7.9'%20ry='17.5'%20stroke-width='1.6'/%3E%3C/g%3E%3Ccircle%20cx='36.2'%20cy='11.8'%20r='2.6'%20fill='%238B5FC9'/%3E%3C/svg%3E",
  },
  openGraph: {
    title: "Meridian — Turn your ICP into booked meetings",
    description:
      "An AI sales workforce for prospecting, research and outreach. Built for modern B2B sales teams.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A0514",
  colorScheme: "dark",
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
      className={`${dmSans.variable} ${instrumentSans.variable} ${instrumentSerif.variable} ${plexMono.variable} ${fraunces.variable}`}
    >
      <body className="antialiased bg-background text-foreground">
        {children}
        <Toaster />
        <SpeedInsights />
      </body>
    </html>
  );
}
