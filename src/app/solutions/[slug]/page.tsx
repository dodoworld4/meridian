import { notFound } from "next/navigation";
import { marketingSolutions } from "@/lib/marketing-catalog";
import { pageMetadata } from "@/lib/site";
import { MarketingDetail } from "@/components/meridian/landing/marketing-detail";

export function generateStaticParams() { return marketingSolutions.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = marketingSolutions.find(p => p.slug === slug);
  return item ? pageMetadata({ title: `${item.title} | Meridian`, description: item.description, path: `/solutions/${slug}` }) : {};
}
export default async function SolutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = marketingSolutions.find(p => p.slug === slug);
  if (!item) notFound();
  return <MarketingDetail entry={item} category="Solutions" />;
}
