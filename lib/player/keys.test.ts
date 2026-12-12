import { describe, expect, test } from "vitest";
import { focusKind, isHelpKey, isSaveKey, shortcut, type KeyPress } from "./keys";

const press = (change: Partial<KeyPress>) =>
  shortcut({ key: " ", modified: false, repeat: false, focus: "other", ...change });

describe("shortcut", () => {
  test("maps space and the arrows", () => {
    expect(press({})).toBe("toggle");
    expect(press({ key: "ArrowLeft" })).toBe("back");
    expect(press({ key: "ArrowRight", repeat: true })).toBe("forward");
  });

  test.each<[string, Partial<KeyPress>]>([
    ["typing", { focus: "typing" }],
    ["a focused control", { focus: "control" }],
    ["a modifier", { modified: true }],
    ["held space", { repeat: true }],
    ["another key", { key: "a" }],
    ["an inherited name", { key: "toString" }],
  ])("leaves %s alone", (_name, change) => {
    expect(press(change)).toBeNull();
  });
});

describe("isHelpKey and isSaveKey", () => {
  const help = (change: object = {}) => isHelpKey({ key: "?", ctrlOrMeta: false, alt: false, focus: "other", ...change });
  test("? opens help except while typing or with a modifier", () => {
    expect(help()).toBe(true);
    expect(help({ focus: "control" })).toBe(true);
    expect(help({ focus: "typing" })).toBe(false);
    expect(help({ ctrlOrMeta: true })).toBe(false);
    expect(help({ key: "/" })).toBe(false);
  });

  const save = (change: object = {}) => isSaveKey({ key: "s", ctrlOrMeta: true, alt: false, shift: false, ...change });
  test("Ctrl or Cmd with S saves, in either case", () => {
    expect(save()).toBe(true);
    expect(save({ key: "S" })).toBe(true);
    expect(save({ ctrlOrMeta: false })).toBe(false);
    expect(save({ shift: true })).toBe(false);
  });
});

describe("focusKind", () => {
  test("a resize handle keeps the arrow keys", () => {
    const handle = { matches: (s: string) => s.includes("[role=separator]"), isContentEditable: false } as unknown as Element;
    expect(focusKind(handle)).toBe("control");
  });
});
