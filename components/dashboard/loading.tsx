import styles from "./dashboard.module.css";

export function DashboardLoading() {
  return (
    <section className={styles.loadingDashboard} aria-label="Loading your dashboard" aria-busy="true">
      <span className={`${styles.skeleton} ${styles.loadingGreeting}`} />
      <section className={styles.loadingPrimaryRow}><span className={`${styles.skeleton} ${styles.loadingHero}`} /><span className={`${styles.skeleton} ${styles.loadingToday}`} /></section>
      <section className={styles.loadingStatsRow}>{[0, 1, 2, 3].map((item) => <span className={`${styles.skeleton} ${styles.loadingStat}`} key={item} />)}</section>
      <section className={styles.loadingLowerRow}><span className={`${styles.skeleton} ${styles.loadingCourses}`} /><span className={`${styles.skeleton} ${styles.loadingPath}`} /></section>
      <span className={`${styles.skeleton} ${styles.loadingRail}`} />
    </section>
  );
}
