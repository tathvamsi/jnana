import { describe, expect, it } from "vitest";
import { timeAgo } from "./time-ago";

const now = Date.parse("2026-12-12T12:00:00Z");
const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

describe("timeAgo", () => {
  it.each([
    [10, "just now"],
    [60, "1 minute ago"],
    [59 * 60, "59 minutes ago"],
    [3600, "1 hour ago"],
    [86_400 * 2, "2 days ago"],
    [604_800 * 3, "3 weeks ago"],
    [2_592_000 * 4, "4 months ago"],
    [31_536_000 * 2, "2 years ago"],
  ])("%i seconds", (seconds, text) => expect(timeAgo(ago(seconds), now)).toBe(text));
  it("treats the future and nonsense as just now", () => {
    expect(timeAgo(ago(-500), now)).toBe("just now");
    expect(timeAgo("not a date", now)).toBe("just now");
  });
});
