import Link from "next/link";
import { highlight } from "@/lib/learn/highlight";
import styles from "./codescrim.module.css";

/** The first lines of a lesson's finished code in a small editor window. The whole window opens the lesson. */
export function CodePreview({ lines, href, label, file = "index.js" }: { lines: string[]; href: string; label: string; file?: string }) {
  return (
    <Link href={href} className={styles.code} aria-label={label}>
      <span className={styles.codeHead} aria-hidden="true">
        <span className={styles.codeType}>{file.split(".").at(-1)?.slice(0, 3).toUpperCase()}</span>
        <span>{file}</span>
      </span>
      <pre><code>{highlight(lines.join("\n"), file).map((piece, i) => (piece.kind ? <span key={i} className={styles[piece.kind]}>{piece.text}</span> : piece.text))}</code></pre>
    </Link>
  );
}
