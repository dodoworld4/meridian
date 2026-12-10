import { MeridianMark } from "@/components/meridian/landing/logo";
import styles from "./route-loading.module.css";

export function RouteLoading() {
  return (
    <div className={styles.screen} role="status">
      <div className={styles.orbit} aria-hidden="true">
        <span className={styles.satellite} />
        <span className={styles.innerRing} />
        <MeridianMark className={styles.mark} size={58} />
      </div>
      <div className={styles.caption}>
        <span className={styles.wordmark} aria-hidden="true">meridian</span>
        <span>Loading…</span>
      </div>
    </div>
  );
}
