import { describe, expect, test } from "vitest";
import { clamp, dragSize, keyDelta } from "./layout";

describe("clamp", () => {
  test("keeps a value in range, and a broken range prefers the minimum", () => {
    expect(clamp(5, 10, 20)).toBe(10);
    expect(clamp(25, 10, 20)).toBe(20);
    expect(clamp(15, 10, 20)).toBe(15);
    expect(clamp(15, 30, 20)).toBe(30);
  });
});

describe("dragSize", () => {
  test("a panel before the handle grows with the pointer", () => {
    expect(dragSize(300, 50, 1, 100, 600)).toBe(350);
  });

  test("a panel after the handle shrinks as the pointer moves forward", () => {
    expect(dragSize(300, 50, -1, 100, 600)).toBe(250);
  });

  test("stops at the limits and rounds", () => {
    expect(dragSize(300, 900, 1, 100, 600)).toBe(600);
    expect(dragSize(300, -900, 1, 100, 600)).toBe(100);
    expect(dragSize(300, 0.4, 1, 100, 600)).toBe(300);
  });
});

describe("keyDelta", () => {
  test("uses the arrows for the handle's own axis", () => {
    expect(keyDelta("ArrowLeft", false, true)).toBe(-24);
    expect(keyDelta("ArrowDown", true, false)).toBe(96);
    expect(keyDelta("ArrowUp", false, true)).toBeNull();
    expect(keyDelta("a", false, true)).toBeNull();
  });
});
