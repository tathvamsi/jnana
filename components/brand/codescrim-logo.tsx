/** The CodeScrim wordmark and original scrim-cursor mark. Theme tokens control every color. */
export function CodeScrimLogo({ compact = false, lockup = false, width }: { theme?: "dark" | "light" | "auto"; compact?: boolean; /** The signal-mark and wordmark side by side. */ lockup?: boolean; width?: number }) {
  const w = width ?? (compact ? 32 : lockup ? 176 : 160);
  const full = !compact;
  return (
    <svg width={w} height={w * (full ? 36 / 176 : 1)} viewBox={full ? "0 0 176 36" : "0 0 36 36"} role="img" aria-label="CodeScrim">
      <title>CodeScrim</title>
      <rect x="2" y="2" width="32" height="32" rx="9" fill="var(--color-background-surface)" stroke="var(--color-border-control)" />
      <path d="M25 10h-9.5a4.5 4.5 0 0 0 0 9h5a4.5 4.5 0 0 1 0 9H11" fill="none" stroke="var(--color-accent)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="26" cy="8" r="2" fill="var(--color-accent)" />
      {full && <text x="44" y="26" fill="var(--color-text-primary)" fontFamily="var(--font-family-heading), sans-serif" fontSize="24" fontWeight="700" letterSpacing="-1.1">codescrim</text>}
    </svg>
  );
}
