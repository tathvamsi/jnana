/** The Jnana wordmark and its lamp mark. Colours come from the theme, so it follows light and dark. */
export function JnanaLogo({ compact = false, lockup = false, width }: { theme?: "dark" | "light" | "auto"; compact?: boolean; /** The lamp mark and the wordmark side by side. */ lockup?: boolean; width?: number }) {
  if (lockup) {
    const w = width ?? 124;
    return (
      <svg width={w} height={w * (36 / 124)} viewBox="0 0 124 36" role="img" aria-label="Jnana">
        <title>Jnana</title>
        <circle cx="18" cy="19" r="13" fill="var(--color-accent)" />
        <path d="M18 5c3.4 4.3 5.1 6.9 5.1 10.3a5.1 5.1 0 0 1-10.2 0C12.9 11.9 14.6 9.3 18 5Z" fill="var(--color-on-accent)" />
        <text x="40" y="27" fill="var(--color-text-primary)" fontFamily="var(--font-family-heading), sans-serif" fontSize="26" fontWeight="600" letterSpacing="-1">jnana</text>
      </svg>
    );
  }
  const w = width ?? (compact ? 32 : 108);
  const ratio = compact ? 1 : 52 / 180;
  return (
    <svg width={w} height={w * ratio} viewBox={compact ? "0 0 44 44" : "0 0 180 52"} role="img" aria-label="Jnana">
      <title>Jnana</title>
      {compact ? (
        <>
          <circle cx="22" cy="25" r="15" fill="var(--color-accent)" />
          <path d="M22 7c4 5 6 8 6 12a6 6 0 0 1-12 0c0-4 2-7 6-12Z" fill="var(--color-on-accent)" />
        </>
      ) : (
        <>
          <text x="0" y="38" fill="var(--color-text-primary)" fontFamily="var(--font-family-heading), sans-serif" fontSize="38" fontWeight="600" letterSpacing="-2">jnana</text>
          <path d="M101 7c5 5 7 9 7 13a7 7 0 0 1-14 0c0-4 2-8 7-13Z" fill="var(--color-accent)" />
          <circle cx="101" cy="18" r="2" fill="var(--color-background-body)" />
        </>
      )}
    </svg>
  );
}
