import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { marketingProducts, marketingSolutions, type MarketingEntry } from "@/lib/marketing-catalog";
import { MarketingStage } from "./voiceos/marketing-stage";
import { VosSiteNav, VosSiteFooter } from "./voiceos/site-chrome";
import styles from "./voiceos/marketing.module.css";

export function MarketingDetail({ entry, category }: { entry: MarketingEntry; category: "Products" | "Solutions" }) {
  const index = marketingProducts.findIndex(p => p.slug === entry.slug);
  const related = category === "Products" ? marketingProducts : marketingSolutions;
  return <div className="vos">
    <VosSiteNav active={`/${category.toLowerCase()}/${entry.slug}`} />
    <main>
      <section className={styles.detailHero}><div className={`${styles.container} ${styles.detailGrid}`}>
        <div><p className={styles.sectionKicker}>{category} / {entry.title}</p><h1>{entry.headline}</h1><p>{entry.description}</p><div className={styles.heroActions}>
          <Link href="/#/signup" className={styles.primary}>Start free trial <ArrowRight size={18} /></Link>
          <Link href="/contact" className={styles.secondary}>Book a demo</Link>
        </div></div>
        <MarketingStage initial={index < 0 ? 1 : index} showControls={false} />
      </div></section>
      <section className={styles.section}><div className={styles.container}>
        <p className={styles.sectionKicker}>IN THE WORKSPACE</p><h2 className={styles.sectionTitle}>What you can do</h2>
        <div className={styles.detailPoints}>{entry.points.map(point => <div key={point} className={styles.detailPoint}><Check size={20} />{point}</div>)}</div>
      </div></section>
      <section className={styles.searchSection}><div className={styles.container}>
        <p className={styles.sectionKicker}>EXPLORE</p><h2 className={styles.sectionTitle}>More from Meridian</h2>
        <div className={styles.solutionGrid}>{related.filter(item => item.slug !== entry.slug).map(item => <Link key={item.slug} href={`/${category.toLowerCase()}/${item.slug}`} className={styles.solutionCard}>
          <h3>{item.title}</h3><p>{item.short}</p><span>Explore <ArrowRight size={16} /></span>
        </Link>)}</div>
      </div></section>
    </main><VosSiteFooter />
  </div>;
}
