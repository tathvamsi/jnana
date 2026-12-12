/** Which brand colour and glyph a course's technology gets. Unknown technologies get a neutral one. */
export const TECHS = ["javascript", "python", "react", "html", "css", "node", "sql", "typescript", "c", "java", "ai"] as const;
export type Tech = (typeof TECHS)[number];

const ALIASES: Record<string, Tech> = {
  js: "javascript", ecmascript: "javascript",
  py: "python",
  reactjs: "react",
  html5: "html", "html/css": "html",
  css3: "css",
  nodejs: "node", "node.js": "node",
  postgres: "sql", postgresql: "sql", mysql: "sql", sqlite: "sql",
  ts: "typescript",
  "c language": "c",
  llm: "ai", "machine learning": "ai", "artificial intelligence": "ai",
};

/** The technology a topic name stands for, or null when it has no brand colour. */
export function techOf(topic: string): Tech | null {
  const key = topic.trim().toLowerCase();
  if ((TECHS as readonly string[]).includes(key)) return key as Tech;
  return ALIASES[key] ?? null;
}
