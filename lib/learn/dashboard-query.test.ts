import { describe, expect, it } from "vitest";
import { defaultQuery, parseQuery, toSearch } from "./dashboard-query";

const parse = (text: string) => parseQuery(new URLSearchParams(text));

describe("dashboard query", () => {
  it("uses the defaults for an empty address", () => {
    expect(parse("")).toEqual(defaultQuery);
  });
  it("reads tab, sort, view and filter", () => {
    expect(parse("tab=started&sort=newest&view=list&q=java")).toEqual({ tab: "started", sort: "newest", view: "list", q: "java" });
  });
  it("ignores values it does not know", () => {
    expect(parse("tab=nope&sort=%00&view=3d")).toEqual(defaultQuery);
  });
  it("limits the filter text", () => {
    expect(parse(`q=${"a".repeat(500)}`).q).toHaveLength(80);
  });
  it("writes only what differs from the defaults", () => {
    expect(toSearch(defaultQuery)).toBe("");
    expect(toSearch({ ...defaultQuery, tab: "started" })).toBe("?tab=started");
    expect(toSearch({ tab: "completed", sort: "popular", view: "list", q: "a b" })).toBe("?tab=completed&sort=popular&view=list&q=a+b");
  });
  it("round-trips", () => {
    const state = { tab: "discover", sort: "newest", view: "list", q: "x" } as const;
    expect(parse(toSearch(state).slice(1))).toEqual(state);
  });
  it("drops a blank filter", () => {
    expect(toSearch({ ...defaultQuery, q: "   " })).toBe("");
  });
});
