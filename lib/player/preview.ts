/** Builds the document for the sandboxed preview iframe. */
import type { Files } from "@/lib/lesson/edits";

export const PREVIEW_SOURCE = "codescrim-preview";
export const PREVIEW_STORAGE_MARKER = "__JNANA_PREVIEW_STORAGE__";
const MAX_STORAGE_KEYS = 100;
const MAX_STORAGE_VALUE = 100_000;
const MAX_STORAGE_TOTAL = 250_000;

export type PreviewStorage = Record<string, string>;

export interface ConsoleLine {
  kind: "log" | "info" | "warn" | "error";
  text: string;
}

const KINDS = ["log", "info", "warn", "error"];

/** Copies only bounded string values from the isolated preview. */
export function sanitizePreviewStorage(value: unknown): PreviewStorage {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>);
  const result: PreviewStorage = Object.create(null) as PreviewStorage;
  let total = 0;
  for (const [key, item] of entries) {
    if (typeof item !== "string" || key.length > 1024 || item.length > MAX_STORAGE_VALUE) continue;
    if (Object.keys(result).length >= MAX_STORAGE_KEYS || total + key.length + item.length > MAX_STORAGE_TOTAL) break;
    result[key] = item;
    total += key.length + item.length;
  }
  return result;
}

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

/** Storage updates are accepted only from this lesson's own opaque-origin iframe. */
export function readPreviewStorageMessage(
  event: Pick<MessageEvent, "origin" | "source" | "data">,
  frame: unknown,
): PreviewStorage | null {
  if (!frame || event.source !== frame || event.origin !== "null") return null;
  if (event.data?.source !== PREVIEW_SOURCE || event.data?.type !== "storage") return null;
  const value = event.data.storage;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return sanitizePreviewStorage(value);
}

/** The page receives a storage snapshot, never access to the app's origin or storage. */
export function injectPreviewStorage(page: string, storage: PreviewStorage): string {
  const safe = JSON.stringify(sanitizePreviewStorage(storage))
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return page.replace(PREVIEW_STORAGE_MARKER, safe);
}

// No network access from learner code.
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:";

const BRIDGE = `
(() => {
const send = (kind, args) => parent.postMessage({ source: "${PREVIEW_SOURCE}", line: {
  kind, text: args.map((a) => {
    if (typeof a === "string") return a;
    try { return JSON.stringify(a) ?? String(a); } catch { return String(a); }
  }).join(" ")
} }, "*");
const data = new Map(Object.entries(${PREVIEW_STORAGE_MARKER}));
const snapshot = () => Object.fromEntries(data.entries());
const save = () => parent.postMessage({ source: "${PREVIEW_SOURCE}", type: "storage", storage: snapshot() }, "*");
const quota = () => new DOMException("The lesson storage limit was reached.", "QuotaExceededError");
const lessonStorage = {
  get length() { return data.size; },
  clear() { data.clear(); save(); },
  getItem(key) { key = String(key); return data.has(key) ? data.get(key) : null; },
  key(index) { return [...data.keys()][Number(index)] ?? null; },
  removeItem(key) { if (data.delete(String(key))) save(); },
  setItem(key, value) {
    key = String(key); value = String(value);
    if (key.length > 1024 || value.length > 100000 || (!data.has(key) && data.size >= 100)) throw quota();
    const old = data.get(key) ?? "";
    const total = [...data].reduce((size, [k, v]) => size + k.length + v.length, 0) - old.length + value.length;
    if (total > 250000) throw quota();
    data.set(key, value);
    save();
  }
};
try {
  Object.defineProperty(window, "localStorage", { configurable: true, value: lessonStorage });
} catch {
  Object.defineProperty(Window.prototype, "localStorage", { configurable: true, get: () => lessonStorage });
}
for (const kind of ["log", "info", "warn", "error"]) console[kind] = (...args) => send(kind, args);
addEventListener("error", (e) => send("error", [e.message]));
addEventListener("unhandledrejection", (e) => send("error", [String(e.reason)]));
})();
`;

const PREVIEW_SHELL = `
<style id="codescrim-preview-shell">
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
