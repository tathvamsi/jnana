import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import styles from "./dashboard.module.css";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel: string;
  href: string;
}

export function EmptyState({ title, description, actionLabel, href }: EmptyStateProps) {
  return (
    <section className={styles.emptyState} aria-labelledby="empty-state-title">
      <svg className={styles.emptyIllustration} viewBox="0 0 72 56" role="img" aria-label="An empty course notebook">
        <path d="M13 8h38a5 5 0 0 1 5 5v34H18a5 5 0 0 1-5-5z" />
        <path d="M19 8v39M26 19h21M26 27h16M26 35h12" />
        <path d="m48 12 8 8-13 13-8 2 2-8z" />
      </svg>
      <h3 id="empty-state-title">{title}</h3>
      <p>{description}</p>
      <Button label={actionLabel} variant="primary" size="md" href={href} as={Link} />
    </section>
  );
}
