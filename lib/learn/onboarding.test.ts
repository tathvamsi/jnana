import { describe, expect, it } from "vitest";
import { answer, dismiss, isOnboarding, shouldShow, stepOf } from "./onboarding";

describe("onboarding", () => {
  it("asks how they found CodeScrim first, then their goal, then stops", () => {
    expect(stepOf({})).toBe(1);
    expect(stepOf({ source: "Friend" })).toBe(2);
    expect(stepOf({ source: "Friend", goal: "Freelancing" })).toBeNull();
  });
  it("saves each answer to the step it belongs to", () => {
    const one = answer({})("Friend");
    expect(one).toEqual({ source: "Friend" });
    expect(answer(one)("Placements")).toEqual({ source: "Friend", goal: "Placements" });
  });
  it("ignores an answer when there is nothing left to ask", () => {
    const done = { source: "a", goal: "b" };
    expect(answer(done)("c")).toBe(done);
  });
  it("can be dismissed at any step", () => {
    expect(stepOf(dismiss({ source: "Friend" }))).toBeNull();
  });
  it("shows only for learners who have not started anything", () => {
    expect(shouldShow({}, false)).toBe(true);
    expect(shouldShow({}, true)).toBe(false);
    expect(shouldShow({ dismissed: true }, false)).toBe(false);
  });
  it("accepts only well-formed stored values", () => {
    expect(isOnboarding({ source: "x" })).toBe(true);
    expect(isOnboarding({ source: 4 })).toBe(false);
    expect(isOnboarding(null)).toBe(false);
  });
});
