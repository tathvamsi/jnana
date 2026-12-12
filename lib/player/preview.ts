/** Builds the document for the sandboxed preview iframe. */
import type { Files } from "@/lib/lesson/edits";

export const PREVIEW_SOURCE = "jnana-preview";

export interface ConsoleLine {
  kind: "log" | "info" | "warn" | "error";
  text: string;
}

const KINDS = ["log", "info", "warn", "error"];

/**
 * The console line in a message from the preview, or null if the message did
 * not come from that frame or has the wrong shape. A sandboxed frame without
 * allow-same-origin always has the origin "null".
 */
export function readConsoleMessage(
  event: Pick<MessageEvent, "origin" | "source" | "data">,
  frame: unknown,
): ConsoleLine | null {
  if (!frame || event.source !== frame || event.origin !== "null") return null;
  if (event.data?.source !== PREVIEW_SOURCE) return null;
  const { kind, text } = event.data.line ?? {};
  if (!KINDS.includes(kind) || typeof text !== "string") return null;
  return { kind, text: text.slice(0, 5000) };
}

// No network access from learner code.
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:";

const BRIDGE = `
const send = (kind, args) => parent.postMessage({ source: "${PREVIEW_SOURCE}", line: {
  kind, text: args.map((a) => {
    if (typeof a === "string") return a;
    try { return JSON.stringify(a) ?? String(a); } catch { return String(a); }
  }).join(" ")
} }, "*");
for (const kind of ["log", "info", "warn", "error"]) console[kind] = (...args) => send(kind, args);
addEventListener("error", (e) => send("error", [e.message]));
addEventListener("unhandledrejection", (e) => send("error", [String(e.reason)]));
`;

const PREVIEW_SHELL = `
<style id="jnana-preview-shell">
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; background: Canvas; color: CanvasText; font: 14px system-ui, sans-serif; }
</style>`;

/** Only a lesson with an HTML file has a page to look at. Otherwise the output is the console alone. */
export const hasPreview = (files: Iterable<string>) => [...files].some((path) => path.endsWith(".html"));

/** `setup` is extra markup that runs before any of the learner's code. */
export function buildPreview(files: Files, setup = ""): string {
  const ofType = (ext: string) => [...files].filter(([path]) => path.endsWith(ext)).map(([, c]) => c);
  const html = ofType(".html");
  // A closing tag inside the code would end the element early.
  const wrap = (tag: string, code: string) =>
    `<${tag}>${code.replace(new RegExp(`</(${tag})`, "gi"), "<\\/$1")}</${tag}>`;

  return [
    "<!doctype html>",
    `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">`,
    wrap("script", BRIDGE),
    PREVIEW_SHELL,
    setup,
    ...ofType(".css").map((c) => wrap("style", c)),
    ...html,
    ...ofType(".js").map((c) => wrap("script", c)),
  ].join("\n");
}
