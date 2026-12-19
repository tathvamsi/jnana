import type { CSSProperties } from "react";
import { Icon, type IconName } from "@/components/shell/icons";
import { techOf, type Tech } from "@/lib/learn/tech";
import { TECH_GLYPHS } from "@/lib/learn/tech-glyphs";
import styles from "./codescrim.module.css";

const STROKE_ICON: Partial<Record<Tech, IconName>> = { sql: "database", ai: "sparkles" };

/** The CSS variables that tint a thumbnail with a technology's brand colour. Unknown topics stay neutral. */
export function techStyle(topic: string): CSSProperties {
  const tech = techOf(topic);
  if (!tech) return {};
  const tile = tech === "python" ? "var(--color-tech-python-accent)" : `var(--color-tech-${tech})`;
  return { "--tech": `var(--color-tech-${tech})`, "--tech-tile": tile } as CSSProperties;
}

/** A technology's logo on a solid tile of its brand colour. */
export function TechMark({ topic, size = 44, neutral = false }: { topic: string; size?: number; neutral?: boolean }) {
  const tech = techOf(topic);
  const glyph = tech ? TECH_GLYPHS[tech] : undefined;
  const icon = (tech && STROKE_ICON[tech]) || "code";
  return (
    <span className={`${styles.mark} ${neutral ? styles.markNeutral : ""}`} style={{ ...techStyle(topic), width: size, height: size }} aria-hidden="true">
      {glyph ? (
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56}><path d={glyph} fill="currentColor" /></svg>
      ) : (
        <Icon name={icon} size={Math.round(size * 0.52)} />
      )}
    </span>
  );
}
