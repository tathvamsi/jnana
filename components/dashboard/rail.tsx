"use client";

import { useRef } from "react";
import type { ReactNode } from "react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@/components/shell/icons";
import styles from "./dashboard.module.css";

export function Rail({ children, label }: { children: ReactNode; label: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const move = (direction: -1 | 1) => rail.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  return (
    <section className={styles.railWrap} aria-label={label}>
      <IconButton label="Scroll recommendations left" tooltip="Scroll left" variant="ghost" icon={<Icon name="chevronLeft" />} onClick={() => move(-1)} />
      <div className={styles.rail} ref={rail} tabIndex={0} aria-label={`${label} cards`}>{children}</div>
      <IconButton label="Scroll recommendations right" tooltip="Scroll right" variant="ghost" icon={<Icon name="chevron" />} onClick={() => move(1)} />
    </section>
  );
}
