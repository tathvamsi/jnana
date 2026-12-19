import styles from "./codescrim.module.css";

/** A round progress meter: Astryx has a bar, not a ring. */
export function ProgressRing({ value, label, size = 56, stroke = 5 }: { value: number; label: string; size?: number; stroke?: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className={styles.ring} style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" aria-hidden="true">
        <circle className={styles.ringTrack} cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
        <circle className={styles.ringFill} cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - clamped / 100)} />
      </svg>
      <span className={styles.ringLabel}>{Math.round(clamped)}%</span>
    </span>
  );
}
