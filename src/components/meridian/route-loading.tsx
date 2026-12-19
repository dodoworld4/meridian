import { MeridianMark } from "@/components/meridian/landing/logo";
import styles from "./route-loading.module.css";

export function MeridianOrbit({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? `${styles.orbit} ${styles.compact}` : styles.orbit} aria-hidden="true">
      <span className={styles.satellite} />
      <span className={styles.innerRing} />
      <MeridianMark className={styles.mark} size={compact ? 26 : 58} animated reversed />
    </div>
  );
}

export function RouteLoading() {
  return (
    <div className={styles.screen} role="status">
      <MeridianOrbit />
      <div className={styles.caption}>
        <span className={styles.wordmark} aria-hidden="true">meridian</span>
        <span>Loading…</span>
      </div>
    </div>
  );
}
