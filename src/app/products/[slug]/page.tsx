import { notFound } from "next/navigation";
import { marketingProducts } from "@/lib/marketing-catalog";
import { pageMetadata } from "@/lib/site";
import { MarketingDetail } from "@/components/meridian/landing/marketing-detail";

export function generateStaticParams() { return marketingProducts.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = marketingProducts.find(p => p.slug === slug);
  return item ? pageMetadata({ title: `${item.title} | Meridian`, description: item.description, path: `/products/${slug}` }) : {};
}
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = marketingProducts.find(p => p.slug === slug);
  if (!item) notFound();
  return <MarketingDetail entry={item} category="Products" />;
}
