/**
 * Signal is CodeScrim's new visual language. All pairs are [light, dark].
 * High-contrast ink and mineral surfaces keep the learning workspace calm;
 * a single citron accent marks actions and progress.
 */
export type Pair = readonly [light: string, dark: string];

export const signalPalette = {
  ink: "#101820",
  panel: "#17232D",
  panelRaised: "#202E39",
  mineral: "#394954",
  chalk: "#F3F7F9",
  citron: "#D7F36A",
  onCitron: "#1B2608",
  info: "#67C9D6",
  success: "#62C98B",
  warning: "#F2BC58",
  danger: "#F07B7C",
  highlight: "#FF8B77",
} as const;

export const signalTokens: Record<string, Pair> = {
  "--color-background-body": ["#F3F7F9", signalPalette.ink],
  "--color-background-surface": ["#FFFFFF", signalPalette.panel],
  "--color-background-card": ["#FFFFFF", signalPalette.panel],
  "--color-background-sidebar": ["#EAF0F4", signalPalette.ink],
  "--color-background-popover": ["#FFFFFF", signalPalette.panelRaised],
  "--color-background-muted": ["#EAF0F4", signalPalette.panelRaised],
  "--color-background-pink": ["#FFF0EC", "#39231F"],
  "--color-background-highlight": ["#FFF0EC", "#39231F"],
  "--color-accent-muted": ["#E5F2B5", "#394723"],
  "--color-background-info": ["#E0F4F6", "#17343A"],
  "--color-background-success": ["#E4F5E9", "#1B3626"],
  "--color-background-warning": ["#FFF1D6", "#3A2D18"],
  "--color-background-error": ["#FCE7E8", "#402126"],

  "--color-border": ["#D2DDE5", "#34424D"],
  "--color-border-accent-soft": ["#A8C84F55", "#D7F36A55"],
  "--color-border-emphasized": ["#AEBEC9", "#52636F"],
  "--color-border-control": ["#778B99", "#82919B"],

  "--color-text-primary": ["#17222B", "#F2F6F8"],
  "--color-text-secondary": ["#52616D", "#B2C0C8"],
  "--color-text-disabled": ["#687985", "#82919B"],
  "--color-text-accent": ["#536700", signalPalette.citron],
  "--color-text-info": ["#0C6270", "#7BD7E2"],
  "--color-text-success": ["#1F7546", "#79D99F"],
  "--color-text-warning": ["#795000", "#FFD27A"],
  "--color-text-error": ["#A52F3E", "#FFA1A6"],
  "--color-text-pink": ["#A13D2C", "#FFAA98"],
  "--color-text-highlight": ["#A13D2C", "#FFAA98"],

  "--color-accent": [signalPalette.citron, signalPalette.citron],
  "--color-on-accent": [signalPalette.onCitron, signalPalette.onCitron],
  "--color-info": [signalPalette.info, signalPalette.info],
  "--color-on-info": ["#10252A", "#10252A"],
  "--color-success": [signalPalette.success, signalPalette.success],
  "--color-on-success": ["#102B1B", "#102B1B"],
  "--color-warning": [signalPalette.warning, signalPalette.warning],
  "--color-on-warning": ["#352100", "#352100"],
  "--color-error": [signalPalette.danger, signalPalette.danger],
  "--color-on-error": ["#3C1216", "#3C1216"],
  "--color-highlight": [signalPalette.highlight, signalPalette.highlight],
  "--color-on-highlight": ["#331B17", "#331B17"],

  "--color-on-dark": ["#F2F6F8", "#F2F6F8"],
  "--color-on-light": ["#17222B", "#17222B"],
  "--color-icon-primary": ["#17222B", "#F2F6F8"],
  "--color-icon-muted": ["#52616D", "#B2C0C8"],

  // Official technology marks retain their recognizable brand colors.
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

export const techs = ["javascript", "python", "react", "html", "css", "node", "sql", "typescript", "c", "java", "ai"] as const;

/** Foreground/background combinations the design keeps above WCAG AA. */
export const textPairs: ReadonlyArray<readonly [fg: string, bg: string, min: number]> = [
  ["--color-text-primary", "--color-background-body", 4.5],
  ["--color-text-primary", "--color-background-surface", 4.5],
  ["--color-text-primary", "--color-background-sidebar", 4.5],
  ["--color-text-primary", "--color-background-muted", 4.5],
  ["--color-text-primary", "--color-background-popover", 4.5],
  ["--color-text-secondary", "--color-background-body", 4.5],
  ["--color-text-secondary", "--color-background-surface", 4.5],
  ["--color-text-secondary", "--color-background-sidebar", 4.5],
  ["--color-text-secondary", "--color-background-muted", 4.5],
  ["--color-text-secondary", "--color-background-popover", 4.5],
  ["--color-text-accent", "--color-background-body", 4.5],
  ["--color-text-accent", "--color-background-surface", 4.5],
  ["--color-text-info", "--color-background-surface", 4.5],
  ["--color-text-info", "--color-background-info", 4.5],
  ["--color-text-success", "--color-background-surface", 4.5],
  ["--color-text-success", "--color-background-success", 4.5],
  ["--color-text-warning", "--color-background-surface", 4.5],
  ["--color-text-warning", "--color-background-warning", 4.5],
  ["--color-text-error", "--color-background-surface", 4.5],
  ["--color-text-error", "--color-background-error", 4.5],
  ["--color-text-pink", "--color-background-pink", 4.5],
  ["--color-text-highlight", "--color-background-highlight", 4.5],
  ["--color-text-primary", "--color-background-pink", 4.5],
  ["--color-on-accent", "--color-accent", 4.5],
  ["--color-on-info", "--color-info", 4.5],
  ["--color-on-success", "--color-success", 4.5],
  ["--color-on-warning", "--color-warning", 4.5],
  ["--color-on-error", "--color-error", 4.5],
  ["--color-border-control", "--color-background-surface", 3],
  ["--color-border-control", "--color-background-body", 3],
];
