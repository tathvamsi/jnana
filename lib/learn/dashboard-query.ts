/** The dashboard's tab, sort, view and filter, as they appear in the address bar. */

export const TABS = ["recent", "discover", "started", "completed"] as const;
export const SORTS = ["recent", "newest", "popular"] as const;
export const VIEWS = ["grid", "list"] as const;

export type Tab = (typeof TABS)[number];
export type Sort = (typeof SORTS)[number];
export type View = (typeof VIEWS)[number];

export interface DashboardQuery {
  tab: Tab;
  sort: Sort;
  view: View;
  /** The filter text. */
  q: string;
}

export const defaultQuery: DashboardQuery = { tab: "discover", sort: "recent", view: "grid", q: "" };

const pick = <T extends string>(allowed: readonly T[], value: string | null, fallback: T): T =>
  allowed.find((a) => a === value) ?? fallback;

/** Unknown or missing values fall back to the defaults, so a hand-edited address never breaks the page. */
export function parseQuery(params: { get(name: string): string | null }): DashboardQuery {
  return {
    tab: pick(TABS, params.get("tab"), defaultQuery.tab),
    sort: pick(SORTS, params.get("sort"), defaultQuery.sort),
    view: pick(VIEWS, params.get("view"), defaultQuery.view),
    q: (params.get("q") ?? "").slice(0, 80),
  };
}

/** The query string for a state, leaving out whatever is the default. */
export function toSearch(query: DashboardQuery): string {
  const params = new URLSearchParams();
  for (const key of ["tab", "sort", "view"] as const) {
    if (query[key] !== defaultQuery[key]) params.set(key, query[key]);
  }
  if (query.q.trim()) params.set("q", query.q);
  const text = params.toString();
  return text ? `?${text}` : "";
}
