"use client";

import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import styles from "./dashboard.module.css";

export function DashboardRetry() {
  const router = useRouter();
  return (
    <section className={styles.retryCard} role="alert">
      <h1>Your dashboard couldn’t load</h1>
      <p>Try again to reload your learning data.</p>
      <Button label="Try again" variant="primary" onClick={() => router.refresh()} />
    </section>
  );
}
