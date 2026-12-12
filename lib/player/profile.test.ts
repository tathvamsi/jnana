import { describe, expect, test } from "vitest";
import { award, createProfileStore, dayOf, emptyProfile, parseProfile, profileKey, visit } from "./profile";

describe("visit", () => {
  test("starts a streak", () => {
    expect(visit(emptyProfile, "2026-03-10")).toMatchObject({ streak: 1, lastDay: "2026-03-10" });
  });

  test("a second visit on the same day changes nothing", () => {
    const first = visit(emptyProfile, "2026-03-10");
    expect(visit(first, "2026-03-10")).toBe(first);
  });

  test("the next day grows the streak, including over a month end and a leap day", () => {
    let p = visit(emptyProfile, "2028-02-28");
    p = visit(p, "2028-02-29");
    p = visit(p, "2028-03-01");
    expect(p.streak).toBe(3);
  });

  test("missing a day starts again at 1", () => {
    const p = visit({ ...emptyProfile, streak: 5, lastDay: "2026-03-10" }, "2026-03-12");
    expect(p.streak).toBe(1);
  });
});

describe("award", () => {
  test("pays once per challenge", () => {
    const once = award(emptyProfile, "js-variables:0", 20);
    expect(once.xp).toBe(20);
    expect(award(once, "js-variables:0", 20)).toBe(once);
    expect(award(once, "js-variables:1", 30).xp).toBe(50);
  });

  test("pays nothing for zero", () => {
    expect(award(emptyProfile, "x", 0)).toBe(emptyProfile);
  });
});

describe("parseProfile", () => {
  test.each([null, "x", 5, [], { xp: -4, streak: 1.5, lastDay: "soon", awarded: [1, "a"] }])("repairs %j", (value) => {
    const p = parseProfile(value);
    expect(p.xp).toBe(0);
    expect(p.lastDay).toBeNull();
    expect(p.awarded.every((a) => typeof a === "string")).toBe(true);
  });
});

describe("store", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
  };

  test("saves, notifies, and loads the same object until a change", () => {
    const storage = memory();
    const store = createProfileStore(() => storage);
    let calls = 0;
    store.subscribe(() => calls++);
    expect(store.load()).toBe(store.load());
    store.award("a:0", 20);
    store.award("a:0", 20);
    expect(calls).toBe(1);
    expect(JSON.parse(storage.data.get(profileKey)!).xp).toBe(20);
    expect(createProfileStore(() => storage).load().xp).toBe(20);
  });

  test("survives broken storage", () => {
    const store = createProfileStore(() => ({ getItem: () => "{not json", setItem: () => { throw new Error("full"); } }));
    expect(store.load()).toEqual(emptyProfile);
    store.award("a:0", 10);
    expect(store.load().xp).toBe(10);
  });
});

test("dayOf uses the local calendar day", () => {
  expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});
