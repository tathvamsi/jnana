import styles from "./dashboard.module.css";

export interface ProgressBarProps {
  value: number;
  label: string;
  showValue?: boolean;
}

export function ProgressBar({ value, label, showValue = false }: ProgressBarProps) {
  const bounded = Math.max(0, Math.min(100, value));
  return (
    <span className={styles.progressGroup}>
      <span className={styles.progressTrack} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={bounded}>
        <span className={styles.progressFill} style={{ width: `${bounded}%` }} />
      </span>
      {showValue && <span className={styles.progressValue}>{bounded}%</span>}
    </span>
  );
}
