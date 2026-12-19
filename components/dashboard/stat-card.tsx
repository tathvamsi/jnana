import styles from "./dashboard.module.css";

export interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  trend?: readonly number[];
  isLoading?: boolean;
}

export function StatCard({ label, value, detail, trend, isLoading = false }: StatCardProps) {
  return (
    <article className={styles.statCard} aria-busy={isLoading}>
      {isLoading ? (
        <span className={styles.statSkeleton} role="status" aria-label="Loading statistic" />
      ) : (
        <>
          <span className={styles.statLabel}>{label}</span>
          <span className={styles.statValue}>{value}</span>
          <span className={styles.statDetail}>{detail}</span>
          {trend && <svg className={styles.sparkline} viewBox="0 0 72 24" aria-hidden="true"><polyline points={trend.map((n, i) => `${i * 12},${22 - n}`).join(" ")} /></svg>}
        </>
      )}
    </article>
  );
}
