import { describe, expect, it } from "vitest";
import { search, type SearchItem } from "./search";

const item = (id: string, kind: SearchItem["kind"], title: string, hint = "", keywords?: string): SearchItem => ({ id, kind, title, hint, href: `/${id}`, keywords });
const items = [
  item("docs", "page", "Docs", "How CodeScrim works"),
  item("js", "course", "Learn JavaScript", "14 modules"),
  item("vars", "lesson", "Variables with let and const", "Learn JavaScript"),
  item("strings", "lesson", "Working with strings", "Learn JavaScript"),
  item("javascript", "topic", "JavaScript", "1 course"),
];

describe("search", () => {
  it("lists courses and pages first when the query is empty", () => {
    expect(search(items, "").map((i) => i.id)).toEqual(["docs", "js"]);
  });
  it("needs every word to match, in any order", () => {
    expect(search(items, "const variables").map((i) => i.id)).toEqual(["vars"]);
    expect(search(items, "python")).toEqual([]);
  });
  it("ranks titles that start with the query above other matches", () => {
    const ids = search(items, "java").map((i) => i.id);
    // "JavaScript" starts with it, "Learn JavaScript" only has a word that does, the lessons only mention it.
    expect(ids.slice(0, 2)).toEqual(["javascript", "js"]);
    expect(ids.indexOf("vars")).toBeGreaterThan(1);
  });
  it("breaks ties by kind and then by title", () => {
    expect(search(items, "learn").map((i) => i.id)).toEqual(["js", "vars", "strings"]);
  });
  it("matches hidden keywords", () => {
    expect(search([item("a", "page", "Support", "", "pricing free")], "pricing")).toHaveLength(1);
  });
  it("respects the limit", () => {
    expect(search(items, "l", 2)).toHaveLength(2);
  });
});
