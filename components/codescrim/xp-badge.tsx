import styles from "./codescrim.module.css";

/** Experience points, in the celebration colour. */
export function XPBadge({ amount }: { amount: number }) {
  return <span className={styles.xp}>{amount.toLocaleString("en-IN")} XP</span>;
}
