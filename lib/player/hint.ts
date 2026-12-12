import type { Challenge } from "@/lib/lesson/script";

/** The lesson's own hint, or else what the tests look for, which never gives the answer away. */
export function hintFor(challenge: Pick<Challenge, "hint" | "tests">): string {
  if (challenge.hint) return challenge.hint;
  const goals = challenge.tests.map((t) => t.description.replace(/[.\s]+$/, ""));
  return `Your code needs to pass ${goals.length === 1 ? "this check" : "these checks"}: ${goals.join("; ")}.`;
}
