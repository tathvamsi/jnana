import { describe, expect, it } from "vitest";
import { pickResume } from "./resume";
import type { Entry } from "./dashboard-items";
import type { CourseCard } from "./catalog";
import type { Plan } from "@/lib/curriculum/plan";
import { emptyJourney, type Journey } from "@/lib/player/journey";

const plan = (id: string, lessons: string[]): Plan =>
  ({ course: { id }, modules: [{ title: "m", lessons: lessons.map((l) => ({ id: l, title: `Lesson ${l}`, summary: "" })) }] }) as unknown as Plan;
const card = (id: string, ready: string[]): CourseCard => ({ id, title: id, readyIds: ready, lessonIds: ready }) as unknown as CourseCard;
const entry = (id: string, lessons: string[], status: "new" | "started", recency: number, ready = lessons): Entry =>
  ({ kind: "course", key: id, card: card(id, ready), plan: plan(id, lessons), status, recency }) as unknown as Entry;

describe("pickResume", () => {
  it("resumes the most recently played started course at its next lesson", () => {
    const journey: Journey = { ...emptyJourney, lessons: { a1: "done", b1: "started" }, order: ["a1", "b1"] };
    const picked = pickResume([entry("a", ["a1", "a2"], "started", 0), entry("b", ["b1", "b2"], "started", 1)], journey);
    expect(picked).toMatchObject({ kind: "resume", card: { id: "b" }, lesson: { id: "b1" }, playable: true });
  });
  it("sends a new learner to the first lesson that exists", () => {
    const picked = pickResume([entry("a", ["a1", "a2"], "new", -1, ["a2"])], emptyJourney);
    expect(picked).toMatchObject({ kind: "start", lesson: { id: "a2" }, percent: 0 });
  });
  it("returns null when nothing can be played", () => {
    expect(pickResume([entry("a", ["a1"], "new", -1, [])], emptyJourney)).toBeNull();
  });
});
