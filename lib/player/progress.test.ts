import { expect, test } from "vitest";
import { createProgressStore, progressKey } from "./progress";

test("saves passed challenges per lesson and ignores bad data", () => {
  const data = new Map([[progressKey("bad"), '["x"]']]);
  const storage = () => ({
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  createProgressStore(storage).save("a", [0]);
  const reloaded = createProgressStore(storage);
  expect(reloaded.load("a")).toEqual([0]);
  expect(reloaded.load("bad")).toBeNull();
});
