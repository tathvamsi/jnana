import { describe, expect, test } from "vitest";
import { copyKey, createCopyStore } from "./learner-copy";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("learner copy", () => {
  test("is saved per lesson and survives a reload", () => {
    const storage = memory();
    createCopyStore(() => storage).save("a", { "main.js": "mine" });
    const reloaded = createCopyStore(() => storage);
    expect(reloaded.load("a")).toEqual({ "main.js": "mine" });
    expect(reloaded.load("b")).toBeNull();
  });

  test("returns the same object until it changes", () => {
    const store = createCopyStore(() => memory({ [copyKey("a")]: '{"main.js":"x"}' }));
    expect(store.load("a")).toBe(store.load("a"));
  });

  test("clear removes it and tells subscribers", () => {
    const storage = memory();
    const store = createCopyStore(() => storage);
    let calls = 0;
    store.subscribe(() => calls++);
    store.save("a", {});
    store.clear("a");
    expect([store.load("a"), storage.data.size, calls]).toEqual([null, 0, 2]);
  });

  test.each(["not json", "[1]", '{"main.js":1}', "null"])("ignores bad data: %s", (raw) => {
    expect(createCopyStore(() => memory({ [copyKey("a")]: raw })).load("a")).toBeNull();
  });

  test("keeps working when storage throws", () => {
    const store = createCopyStore(() => {
      throw new Error("blocked");
    });
    store.save("a", { "main.js": "x" });
    expect(store.load("a")).toEqual({ "main.js": "x" });
  });
});
