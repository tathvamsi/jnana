import styles from "./dashboard.module.css";

export function Skeleton({ className = "", label = "Loading" }: { className?: string; label?: string }) {
  return <span className={`${styles.skeleton} ${className}`} role="status" aria-label={label} />;
}
