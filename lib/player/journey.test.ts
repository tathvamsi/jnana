import { describe, expect, it } from "vitest";
import type { Plan } from "@/lib/curriculum/plan";
import {
  courseProgress,
  courseStatus,
  finishedOn,
  createJourneyStore,
  emptyJourney,
  journeyKey,
  library,
  markDone,
  markStarted,
  moduleProgress,
  nextLesson,
  parseJourney,
} from "./journey";

const lesson = (id: string) => ({ id, title: id, level: "beginner" as const, language: "javascript" as const, summary: "", durationSec: 120 });
const plan = (id: string, ...modules: string[][]): Plan => ({
  id,
  title: id,
  description: "",
  modules: modules.map((ids, i) => ({ id: `${id}-m${i}`, title: `m${i}`, kind: "project" as const, lessons: ids.map(lesson) })),
});
const A = plan("a", ["a1", "a2"], ["a3"]);
const B = plan("b", ["b1"]);

describe("markStarted and markDone", () => {
  it("records the first play and keeps the same object when nothing changes", () => {
    const one = markStarted(emptyJourney, "a1");
    expect(one.lessons).toEqual({ a1: "started" });
    expect(markStarted(one, "a1")).toBe(one);
  });
  it("never moves a finished lesson back to started", () => {
    const done = markDone(markStarted(emptyJourney, "a1"), "a1");
    expect(markStarted(done, "a1").lessons.a1).toBe("done");
  });
  it("keeps the most recent lesson last", () => {
    const j = markStarted(markStarted(markStarted(emptyJourney, "a1"), "b1"), "a1");
    expect(j.order).toEqual(["b1", "a1"]);
    expect(j.last).toBe("a1");
  });
});

describe("progress", () => {
  const j = markDone(markDone(emptyJourney, "a1"), "a3");
  it("counts finished lessons in a course and in a module", () => {
    expect(courseProgress(A, j)).toEqual({ done: 2, total: 3, percent: 66 });
    expect(moduleProgress(A.modules[0], j)).toEqual({ done: 1, total: 2, percent: 50 });
  });
  it("is 0 percent for an empty course", () => {
    expect(courseProgress(plan("e"), emptyJourney).percent).toBe(0);
  });
  it("names a course new, started or completed", () => {
    expect(courseStatus(A, emptyJourney)).toBe("new");
    expect(courseStatus(A, markStarted(emptyJourney, "a2"))).toBe("started");
    expect(courseStatus(A, markDone(j, "a2"))).toBe("completed");
  });
});

describe("nextLesson", () => {
  it("starts at the first lesson", () => {
    expect(nextLesson(A, emptyJourney)?.id).toBe("a1");
  });
  it("resumes the lesson played last while it is unfinished", () => {
    expect(nextLesson(A, markStarted(markDone(emptyJourney, "a1"), "a3"))?.id).toBe("a3");
  });
  it("moves on to the first unfinished lesson once the last one is done", () => {
    expect(nextLesson(A, markDone(emptyJourney, "a1"))?.id).toBe("a2");
  });
  it("is null when everything is done", () => {
    expect(nextLesson(B, markDone(emptyJourney, "b1"))).toBeNull();
  });
});

describe("library tabs", () => {
  it("sorts courses by what the learner touched", () => {
    const j = markDone(markStarted(markStarted(emptyJourney, "a1"), "b1"), "b1");
    const tabs = library([A, B], j);
    expect(tabs.Recent.map((p) => p.id)).toEqual(["b", "a"]);
    expect(tabs.Started.map((p) => p.id)).toEqual(["a"]);
    expect(tabs.Completed.map((p) => p.id)).toEqual(["b"]);
    expect(tabs.Discover).toEqual([]);
  });
  it("lists untouched courses under Discover only", () => {
    const tabs = library([A, B], emptyJourney);
    expect(tabs.Discover).toHaveLength(2);
    expect(tabs.Recent).toHaveLength(0);
  });
});

describe("parseJourney", () => {
  it("drops anything it does not understand", () => {
    expect(parseJourney(null)).toBe(emptyJourney);
    expect(parseJourney({ lessons: { a: "done", b: "weird" }, last: "zzz", order: ["a", 4, "b"] })).toEqual({
      lessons: { a: "done" },
      last: null,
      order: ["a"],
      days: {},
    });
  });
});

describe("daily goal", () => {
  it("counts the lessons finished on a day", () => {
    let j = markDone(emptyJourney, "a1", "2026-12-12");
    j = markDone(j, "a2", "2026-12-11");
    expect(finishedOn(j, "2026-12-12")).toBe(1);
    expect(finishedOn(j, "2026-12-10")).toBe(0);
  });
  it("keeps only well-formed days for finished lessons", () => {
    const j = parseJourney({ lessons: { a: "done", b: "started" }, order: [], days: { a: "2026-12-12", b: "2026-12-12", c: "x" } });
    expect(j.days).toEqual({ a: "2026-12-12" });
  });
});

describe("journey store", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
  };
  it("saves, notifies and survives a reload", () => {
    const backend = memory();
    const store = createJourneyStore(() => backend);
    let calls = 0;
    store.subscribe(() => calls++);
    store.started("a1");
    store.done("a1");
    expect(calls).toBe(2);
    expect(createJourneyStore(() => backend).load().lessons).toEqual({ a1: "done" });
    expect(backend.data.has(journeyKey)).toBe(true);
  });
  it("returns the same object until something changes", () => {
    const store = createJourneyStore(() => memory());
    expect(store.load()).toBe(store.load());
  });
});
