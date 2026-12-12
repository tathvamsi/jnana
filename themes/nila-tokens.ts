/**
 * Nila: Jnana's colour decisions as plain data, as [light, dark] pairs.
 * Kept free of Astryx imports so tests can check contrast on the exact values the theme ships.
 */
export type Pair = readonly [light: string, dark: string];

export const brand = {
  mint: "#34D399",
  sky: "#38BDF8",
  pink: "#F472B6",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
  ink: "#0B0D10",
} as const;

export const nilaTokens: Record<string, Pair> = {
  // Surfaces
  "--color-background-body": ["#F7F8FA", "#0B0D10"],
  "--color-background-surface": ["#FFFFFF", "#161A20"],
  "--color-background-card": ["#FFFFFF", "#161A20"],
  // The rail is the darkest level, the page sits between it and the raised cards.
  "--color-background-sidebar": ["#EBEEF3", "#090B0E"],
  "--color-background-popover": ["#FFFFFF", "#1B1F26"],
  "--color-background-muted": ["#EEF1F5", "#1B1F26"],
  // Borders
  "--color-border": ["#DCE1E8", "#262C35"],
  "--color-border-accent-soft": ["#04785766", "#34D39966"],
  "--color-border-emphasized": ["#C3CAD5", "#3B424E"],
  "--color-border-control": ["#6F7888", "#7A8393"],
  // Text
  "--color-text-primary": ["#12151A", "#EEF1F5"],
  "--color-text-secondary": ["#505968", "#A5AEBC"],
  "--color-text-disabled": ["#6F7888", "#7A8393"],
  "--color-text-accent": ["#047857", brand.mint],
  "--color-text-info": ["#0369A1", brand.sky],
  "--color-text-success": ["#15803D", brand.success],
  "--color-text-warning": ["#9A4506", brand.warning],
  "--color-text-error": ["#B91C1C", "#F87171"],
  "--color-text-pink": ["#BE185D", brand.pink],
  // Accent (mint) and status fills, each with the ink that sits on it
  "--color-accent": [brand.mint, brand.mint],
  "--color-on-accent": [brand.ink, brand.ink],
  "--color-info": [brand.sky, brand.sky],
  "--color-on-info": [brand.ink, brand.ink],
  "--color-success": [brand.success, brand.success],
  "--color-on-success": [brand.ink, brand.ink],
  "--color-warning": [brand.warning, brand.warning],
  "--color-on-warning": [brand.ink, brand.ink],
  "--color-error": [brand.error, brand.error],
  "--color-on-error": [brand.ink, brand.ink],
  // Celebration (pink) surfaces for XP, streaks and finished lessons
  "--color-background-pink": ["#FCE7F3", "#3A1226"],
  // Technology brand colours: thumbnails, icons and chips. Same in both modes, they are the brands' own.
  "--color-tech-javascript": ["#F7DF1E", "#F7DF1E"],
  "--color-tech-python": ["#3776AB", "#3776AB"],
  "--color-tech-python-accent": ["#FFD43B", "#FFD43B"],
  "--color-tech-react": ["#61DAFB", "#61DAFB"],
  "--color-tech-html": ["#E34F26", "#E34F26"],
  "--color-tech-css": ["#1572B6", "#1572B6"],
  "--color-tech-node": ["#5FA04E", "#5FA04E"],
  "--color-tech-sql": ["#F29111", "#F29111"],
  "--color-tech-typescript": ["#3178C6", "#3178C6"],
  "--color-tech-c": ["#A8B9CC", "#A8B9CC"],
  "--color-tech-java": ["#E76F00", "#E76F00"],
  "--color-tech-ai": ["#A78BFA", "#A78BFA"],
};

/** The technologies that have a brand colour token, in the order the thumbnails know them. */
export const techs = ["javascript", "python", "react", "html", "css", "node", "sql", "typescript", "c", "java", "ai"] as const;

/** Foreground/background pairs that must reach WCAG AA, with the minimum ratio. */
export const textPairs: ReadonlyArray<readonly [fg: string, bg: string, min: number]> = [
  ["--color-text-primary", "--color-background-sidebar", 4.5],
  ["--color-text-secondary", "--color-background-sidebar", 4.5],
  ["--color-text-warning", "--color-background-sidebar", 4.5],
  ["--color-text-accent", "--color-background-sidebar", 4.5],
  ["--color-text-secondary", "--color-background-card", 4.5],
  ["--color-text-info", "--color-background-card", 4.5],
  ["--color-text-primary", "--color-background-body", 4.5],
  ["--color-text-primary", "--color-background-surface", 4.5],
  ["--color-text-primary", "--color-background-muted", 4.5],
  ["--color-text-primary", "--color-background-popover", 4.5],
  ["--color-text-secondary", "--color-background-body", 4.5],
  ["--color-text-secondary", "--color-background-surface", 4.5],
  ["--color-text-secondary", "--color-background-muted", 4.5],
  ["--color-text-secondary", "--color-background-popover", 4.5],
  ["--color-text-accent", "--color-background-body", 4.5],
  ["--color-text-accent", "--color-background-surface", 4.5],
  ["--color-text-accent", "--color-background-muted", 4.5],
  ["--color-text-info", "--color-background-surface", 4.5],
  ["--color-text-success", "--color-background-surface", 4.5],
  ["--color-text-warning", "--color-background-surface", 4.5],
  ["--color-text-error", "--color-background-surface", 4.5],
  ["--color-text-pink", "--color-background-pink", 4.5],
  ["--color-text-primary", "--color-background-pink", 4.5],
  ["--color-on-accent", "--color-accent", 4.5],
  ["--color-on-info", "--color-info", 4.5],
  ["--color-on-success", "--color-success", 4.5],
  ["--color-on-warning", "--color-warning", 4.5],
  ["--color-on-error", "--color-error", 4.5],
  // Non-text: the edge of a field must stand out from the surface it sits on (WCAG 1.4.11).
  ["--color-border-control", "--color-background-surface", 3],
  ["--color-border-control", "--color-background-body", 3],
];
