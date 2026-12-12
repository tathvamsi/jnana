import { Badge } from "@astryxdesign/core/Badge";
import { Icon } from "@/components/shell/icons";
import styles from "./jnana.module.css";

/** Every seventh day of a streak is a milestone, and the only time the streak turns celebratory pink. */
export const isMilestone = (days: number) => days > 0 && days % 7 === 0;

/** A flame and the day count, with a bar for today's goal. Amber for the streak, mint for the progress. */
export function StreakChip({ days, goalPercent, goalLabel }: { days: number; goalPercent: number; goalLabel: string }) {
  const clamped = Math.max(0, Math.min(100, goalPercent));
  return (
    <span className={styles.streak}>
      <span className={styles.streakRow} role="img" aria-label={`${days} day streak. ${goalLabel}`}>
        <Icon name="flame" size={14} />
        {days}-day streak
        {isMilestone(days) && <Badge variant="pink" label="Milestone" />}
      </span>
      <span className={styles.bar} role="progressbar" aria-label="Daily goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped}>
        <span className={styles.barFill} style={{ width: `${clamped}%` }} />
      </span>
    </span>
  );
}
