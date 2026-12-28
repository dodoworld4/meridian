"use client";

import { ArrowRight, ArrowDown } from "lucide-react";
import { MarketingStage } from "./marketing-stage";
import styles from "./marketing.module.css";

export default function Hero({ signedIn, onNavigate }: {
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return <section className={styles.hero}>
    <div className={styles.heroGrid} aria-hidden="true" />
    <div className={styles.heroInner}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}><span /> AI research agent for B2B sales teams</p>
        <h1>Know who to call.<br /><em>And exactly why.</em></h1>
        <p className={styles.heroDescription}>Turn your lead list into sourced prospect briefs, clear priorities and personal first emails.</p>
        <div className={styles.heroActions}>
          <button type="button" className={styles.primary} onClick={() => onNavigate(signedIn ? "app" : "signup")}>{signedIn ? "Open workspace" : "Start free trial"} <ArrowRight size={18} /></button>
          <a className={styles.secondary} href="#platform-workflow">Explore the platform <ArrowDown size={16} /></a>
        </div>
        <a className={styles.heroSearchLink} href="#try-research">Try a live prospect search <ArrowRight size={15} /></a>
      </div>
      <div className={styles.heroVisual}><MarketingStage autoplay /></div>
    </div>
  </section>;
}
