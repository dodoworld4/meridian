import type { Metadata } from "next";

const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "")
  || "https://meridian-one-flame.vercel.app";

export const siteUrl = new URL(configured);
export const siteName = "Meridian";
export const siteDescription =
  "AI prospect research for outbound teams. Describe the buyer you need, get researched briefs with the source behind every claim, and turn real buying signals into a personal first email.";

export const ogImage = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "Meridian — AI prospect research with sourced evidence",
};

export function pageMetadata({ title, description = siteDescription, path }: {
  title: string;
  description?: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName,
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
    },
  };
}
