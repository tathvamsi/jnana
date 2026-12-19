import styles from "./dashboard.module.css";

export interface CodePreviewProps {
  lines: readonly string[];
  filename: string;
  compact?: boolean;
}

const TOKEN = /(\/\/.*|\b(?:const|let|return|function|console)\b|"[^"]*"|'[^']*'|\b\d+\b)/g;

function colorize(line: string) {
  return line.split(TOKEN).filter(Boolean).map((part, index) => {
    const type = part.startsWith("//") ? styles.codeComment : /^(const|let|return|function|console)$/.test(part) ? styles.codeKeyword : part.startsWith('"') || part.startsWith("'") ? styles.codeString : /^\d+$/.test(part) ? styles.codeNumber : "";
    return <span className={type} key={`${index}-${part}`}>{part}</span>;
  });
}

export function CodePreview({ lines, filename, compact = false }: CodePreviewProps) {
  const visible = compact ? lines.slice(0, 3) : lines.slice(0, 5);
  return (
    <section className={`${styles.codePreview} ${compact ? styles.codePreviewCompact : styles.codePreviewHero}`} aria-label={`Code preview, ${filename}`}>
      <header className={styles.codeHeader}>
        <span className={styles.windowDots} aria-hidden="true"><i /><i /><i /></span>
        <span className={styles.fileTab}>{filename}</span>
      </header>
      <pre>{visible.map((line, index) => <code key={`${index}-${line}`}>{colorize(line)}</code>)}</pre>
    </section>
  );
}
