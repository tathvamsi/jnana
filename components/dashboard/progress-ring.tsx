import type { ReactNode } from "react";
import styles from "./dashboard.module.css";

export interface ProgressRingProps {
  value: number;
  size?: "small" | "large";
  label: string;
  children?: ReactNode;
}

export function ProgressRing({ value, size = "large", label, children }: ProgressRingProps) {
  const bounded = Math.max(0, Math.min(100, value));
  const radius = size === "small" ? 8 : 19;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className={`${styles.ring} ${size === "small" ? styles.ringSmall : styles.ringLarge}`} role="img" aria-label={`${label}: ${bounded}%`}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className={styles.ringTrack} cx="24" cy="24" r={radius} />
        <circle className={styles.ringValue} cx="24" cy="24" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - bounded / 100)} />
      </svg>
      {children && <span className={styles.ringText}>{children}</span>}
    </span>
  );
}
