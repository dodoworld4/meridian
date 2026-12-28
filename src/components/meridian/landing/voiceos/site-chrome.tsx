"use client";

import Link from "next/link";
import { MeridianMark } from "../logo";
import { marketingProducts, marketingSolutions } from "@/lib/marketing-catalog";
import { MeridianMenuBar } from "./menu-bar";
import styles from "./marketing.module.css";

export function VosSiteNav({ active }: { active?: string }) {
  return <MeridianMenuBar tone="light" active={active} />;
}

const footerGroups = [
  { title: "Platform", links: [{ title: "Overview", href: "/research/product" }, { title: "How it works", href: "/research/method" }, { title: "Pricing", href: "/research/pricing" }] },
  { title: "Products", links: marketingProducts.map(p => ({ title: p.title, href: `/products/${p.slug}` })) },
  { title: "Solutions", links: [...marketingSolutions.map(p => ({ title: p.title, href: `/solutions/${p.slug}` })), { title: "Managed research", href: "/research/managed" }] },
  { title: "Company", links: [{ title: "Contact", href: "/contact" }, { title: "FAQ", href: "/research/faq" }, { title: "Security", href: "/security" }, { title: "Privacy", href: "/privacy" }, { title: "Terms", href: "/terms" }, { title: "Connect ChatGPT", href: "/connect/chatgpt" }] },
];

export function VosSiteFooter() {
  return <footer className={styles.footer}><div className={styles.container}>
    <div className={styles.footerGrid}>
      <div><Link href="/" className={styles.footerBrand}><MeridianMark size={26} /> Meridian</Link><p className="mt-3">AI prospect research for sales teams.</p></div>
      {footerGroups.map(group => <div key={group.title}><h3>{group.title}</h3><ul>{group.links.map(link => <li key={link.href}><Link href={link.href}>{link.title}</Link></li>)}</ul></div>)}
    </div><div className={styles.footerBottom}><span>© 2026 Meridian</span><Link href="/contact">Contact Meridian</Link></div>
  </div></footer>;
}

export function VosPageHero({ eyebrow, title, description, children }: {
  eyebrow: string; title: string; description: string; children?: React.ReactNode;
}) {
  return <section className={styles.pageIntro}><div className={styles.container}>
    <p className={styles.sectionKicker}>{eyebrow}</p><h1>{title}</h1><p>{description}</p>
    {children && <div className={styles.heroActions}>{children}</div>}
  </div></section>;
}
