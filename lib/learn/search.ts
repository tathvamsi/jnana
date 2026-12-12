/** The command palette's search: what can be found, and how a query ranks it. */

export type SearchKind = "course" | "lesson" | "topic" | "page";

export interface SearchItem {
  id: string;
  kind: SearchKind;
  title: string;
  /** A short line shown under the title. */
  hint: string;
  href: string;
  /** Extra words that should match but are not shown. */
  keywords?: string;
}

const KIND_ORDER: Record<SearchKind, number> = { course: 0, lesson: 1, topic: 2, page: 3 };

/**
 * Every word of the query must appear in the item. Titles that start with the query rank first,
 * then titles with a word that starts with it, then any other match. An empty query lists the
 * courses and pages, since those are the places people go to first.
 */
export function search(items: SearchItem[], query: string, limit = 8): SearchItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return items.filter((i) => i.kind === "course" || i.kind === "page").slice(0, limit);
  }
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const haystack = `${title} ${item.hint} ${item.keywords ?? ""}`.toLowerCase();
    if (!words.every((w) => haystack.includes(w))) continue;
    const joined = words.join(" ");
    const score = title.startsWith(joined) ? 3 : title.split(/\W+/).some((t) => t.startsWith(words[0])) ? 2 : 1;
    scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((s) => s.item);
}
