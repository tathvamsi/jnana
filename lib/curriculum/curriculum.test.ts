import { describe, expect, test } from "vitest";
import { loadCurriculum, loadPublished } from "./load";
import { briefFor, courseOf, lessonContext, planOf } from "./plan";
import { courseSchema, lessonMetaSchema, moduleSchema, pathSchema, type Curriculum } from "./schema";
import { validateCurriculum } from "./validate";

const lesson = (id: string, over: object = {}) =>
  lessonMetaSchema.parse({ id, title: id, durationSec: 180, concepts: ["c"], hasChallenge: true, xp: 20, ...over });
const mod = (id: string, kind: "project" | "practice", lessons: string[]) =>
  moduleSchema.parse({ id, title: id, kind, summary: "s", lessons, ...(kind === "project" ? { projectDemoUrl: "https://x.test/d" } : {}) });
const course = (id: string, modules: string[], over: object = {}) =>
  courseSchema.parse({
    id, title: id, tech: "JS", level: "beginner", estimatedHours: 2, whoItsFor: "w", whatYoullBuild: ["a"],
    learningObjectives: ["o"], prerequisites: [], modules, lastReviewed: "2026-01-01", techVersion: "v1", ...over,
  });
const path = (courses: string[], over: object = {}) =>
  pathSchema.parse({ id: "p", title: "P", tagline: "t", targetRole: "r", level: "beginner", estimatedHours: 2, courses, outcomes: ["o"], prerequisites: [], ...over });

/** A valid course: project (2 lessons, last is the mini-project), practice (3 challenges). */
function valid(): Curriculum {
  return {
    paths: [path(["c"])],
    courses: [course("c", ["m1", "m2"])],
    modules: [mod("m1", "project", ["a", "b"]), mod("m2", "practice", ["d1", "d2", "d3"])],
    lessons: [lesson("a"), lesson("b", { isMiniProject: true }), lesson("d1"), lesson("d2"), lesson("d3")],
  };
}
const errorsOf = (data: Curriculum, options = {}) => validateCurriculum(data, options).errors;

describe("schemas", () => {
  test("a lesson over 5 minutes is rejected, and exactly 5 is fine", () => {
    expect(lessonMetaSchema.safeParse({ ...lesson("a"), durationSec: 301 }).error?.issues[0].message).toContain("5 minutes");
    expect(lessonMetaSchema.safeParse({ ...lesson("a"), durationSec: 300 }).success).toBe(true);
  });

  test("a project module needs a demo, and no lesson may repeat", () => {
    expect(moduleSchema.safeParse({ id: "m", title: "m", kind: "project", summary: "s", lessons: ["a"] }).success).toBe(false);
    expect(moduleSchema.safeParse({ id: "m", title: "m", kind: "practice", summary: "s", lessons: ["a", "a"] }).success).toBe(false);
  });

  test("a date must be real, and ids must be slugs", () => {
    expect(courseSchema.safeParse({ ...course("c", ["m"]), lastReviewed: "2026-02-30" }).success).toBe(false);
    expect(courseSchema.safeParse({ ...course("c", ["m"]), id: "../x" }).success).toBe(false);
  });

  test("tags and syllabus map are optional pieces with a fixed shape", () => {
    expect(course("c", ["m"]).tags).toEqual([]);
    expect(courseSchema.safeParse({ ...course("c", ["m"]), tags: ["cool"] }).success).toBe(false);
    const withMap = course("c", ["m"], { syllabusMap: [{ university: "VTU", subjectCode: "21CS", units: ["Unit 1"] }] });
    expect(withMap.syllabusMap?.[0].university).toBe("VTU");
  });
});

describe("validateCurriculum", () => {
  test("accepts a valid curriculum and reports hours", () => {
    const report = validateCurriculum(valid());
    expect(report.errors).toEqual([]);
    expect(report.courses[0]).toMatchObject({ id: "c", lessons: 5, hours: 0.3 });
    expect(report.paths[0]).toMatchObject({ id: "p", hours: 0.3 });
  });

  test("modules must alternate, starting with a project", () => {
    const data = valid();
    data.courses = [course("c", ["m2", "m1"])];
    expect(errorsOf(data).join()).toContain("module 1 \"m2\" is a practice module, but a project module comes here");
  });

  test("a project module cannot be left without its practice module", () => {
    const data = valid();
    data.courses = [course("c", ["m1"])];
    expect(errorsOf(data).join()).toContain("no practice module after it");
  });

  test.each([[2], [9]])("a practice module with %i challenges is rejected", (count) => {
    const data = valid();
    const ids = Array.from({ length: count }, (_, i) => `x${i}`);
    data.modules[1] = mod("m2", "practice", ids);
    data.lessons = [lesson("a"), lesson("b", { isMiniProject: true }), ...ids.map((id) => lesson(id))];
    expect(errorsOf(data).join()).toContain(`needs 3 to 8 challenges, and has ${count}`);
  });

  test("3 and 8 challenges are both fine", () => {
    for (const count of [3, 8]) {
      const data = valid();
      const ids = Array.from({ length: count }, (_, i) => `x${i}`);
      data.modules[1] = mod("m2", "practice", ids);
      data.lessons = [lesson("a"), lesson("b", { isMiniProject: true }), ...ids.map((id) => lesson(id))];
      expect(errorsOf(data)).toEqual([]);
    }
  });

  test("a practice lesson must have a challenge", () => {
    const data = valid();
    data.lessons[2] = lesson("d1", { hasChallenge: false });
    expect(errorsOf(data).join()).toContain("practice lessons without a challenge: d1");
  });

  test("a project module must end with its mini-project, and only once", () => {
    const data = valid();
    data.lessons[1] = lesson("b");
    expect(errorsOf(data).join()).toContain('must end with its mini-project, and "b" is not marked');
    data.lessons[1] = lesson("b", { isMiniProject: true });
    data.lessons[0] = lesson("a", { isMiniProject: true });
    expect(errorsOf(data).join()).toContain("the mini-project must come last, not a");
  });

  test("most lessons must last 2 to 4 minutes", () => {
    const data = valid();
    data.lessons = data.lessons.map((l) => ({ ...l, durationSec: 280 }));
    expect(errorsOf(data).join()).toContain("only 0 of 5 lessons last 2 to 4 minutes");
    data.lessons = data.lessons.map((l, i) => ({ ...l, durationSec: i < 4 ? 180 : 280 }));
    expect(errorsOf(data)).toEqual([]);
  });

  test("references to missing things are reported", () => {
    const data = valid();
    data.modules[0] = mod("m1", "project", ["a", "ghost"]);
    data.courses = [course("c", ["m1", "m2", "m9"], { prerequisites: ["nope"] })];
    data.paths = [path(["c", "missing"])];
    const text = errorsOf(data).join("\n");
    expect(text).toContain('module "m1": no lesson "ghost"');
    expect(text).toContain('course "c": no module "m9"');
    expect(text).toContain('course "c" prerequisites: no course "nope"');
    expect(text).toContain('path "p": no course "missing"');
  });

  test("a lesson or module cannot belong to two places, or be defined twice", () => {
    const data = valid();
    data.modules.push(mod("m3", "practice", ["d1", "d2", "d3"]));
    data.courses.push(course("c2", ["m1", "m3"]));
    const text = errorsOf(data).join("\n");
    expect(text).toContain('lesson "d1" is in two modules');
    expect(text).toContain('module "m1" is in two courses');
    data.lessons.push(lesson("a"));
    expect(errorsOf(data).join()).toContain('lesson "a" is defined twice');
  });

  test("prerequisite cycles are found, including a course that needs itself", () => {
    const data = valid();
    const other = (id: string, need: string) => course(id, ["m1", "m2"], { prerequisites: [need] });
    data.courses = [other("a1", "a2"), other("a2", "a3"), other("a3", "a1")];
    data.modules = [mod("m1", "project", ["a", "b"]), mod("m2", "practice", ["d1", "d2", "d3"])];
    data.paths = [];
    expect(errorsOf(data).join()).toContain("a1 -> a2 -> a3 -> a1");
    data.courses = [other("solo", "solo")];
    expect(errorsOf(data).join()).toContain("solo -> solo");
  });

  test("a chain of prerequisites is not a cycle", () => {
    const data = valid();
    data.courses = [course("c", ["m1", "m2"]), course("d", ["m3", "m4"], { prerequisites: ["c"] })];
    data.modules.push(mod("m3", "project", ["e", "f"]), mod("m4", "practice", ["g1", "g2", "g3"]));
    data.lessons.push(lesson("e"), lesson("f", { isMiniProject: true }), lesson("g1"), lesson("g2"), lesson("g3"));
    data.paths = [path(["c", "d"], { estimatedHours: 4 })];
    expect(errorsOf(data)).toEqual([]);
    data.paths = [path(["d", "c"], { estimatedHours: 4 })];
    expect(errorsOf(data).join()).toContain('"d" comes before "c", which it needs');
  });

  test("estimated hours must cover the lessons", () => {
    const data = valid();
    data.courses = [course("c", ["m1", "m2"], { estimatedHours: 0.1 })];
    expect(errorsOf(data).join()).toContain("estimatedHours is 0.1, but the lessons alone last 0.3 hours");
    data.courses = [course("c", ["m1", "m2"])];
    data.paths = [path(["c"], { estimatedHours: 0.1 })];
    expect(errorsOf(data).join()).toContain('path "p": estimatedHours is 0.1');
  });

  test("a review date in the future is rejected", () => {
    const data = valid();
    data.courses = [course("c", ["m1", "m2"], { lastReviewed: "2027-01-01" })];
    expect(errorsOf(data, { today: new Date("2026-06-01") }).join()).toContain("lastReviewed is in the future");
  });

  test("a published scrim must match its plan", () => {
    const published = new Map([["a", { durationSec: 180, hasChallenge: false }]]);
    expect(errorsOf(valid(), { published }).join()).toContain('"a": the plan says hasChallenge is true, the scrim says false');
    const drift = new Map([["a", { durationSec: 100, hasChallenge: true }]]);
    expect(validateCurriculum(valid(), { published: drift }).warnings.join()).toContain("planned 180 s, published 100 s");
  });

  test("unused lessons and modules are warned about", () => {
    const data = valid();
    data.lessons.push(lesson("orphan"));
    expect(validateCurriculum(data).warnings.join()).toContain('lesson "orphan" is in no module');
  });
});

describe("the real content", () => {
  const { curriculum, errors } = loadCurriculum();

  test("parses and passes every rule", () => {
    expect(errors).toEqual([]);
    const report = validateCurriculum(curriculum, { published: loadPublished() });
    expect(report.errors).toEqual([]);
    expect(report.courses.length).toBeGreaterThan(0);
    expect(report.paths.length).toBeGreaterThan(0);
  });
});

describe("plan", () => {
  const data = valid();

  test("lists lessons in order and briefs the writer", () => {
    const plan = planOf(data, "c")!;
    expect(plan.modules.map((m) => m.kind)).toEqual(["project", "practice"]);
    const brief = briefFor(plan, "b")!;
    expect(brief.brief).toContain("lesson 2 of 5");
    expect(brief.brief).toContain("finishes the working mini-project");
    expect(brief.brief).toContain('next lesson is "d1"');
    expect(briefFor(plan, "d1")!.brief).toContain("practice module");
    expect(briefFor(plan, "d3")!.brief).toContain("last lesson");
    expect(briefFor(plan, "ghost")).toBeNull();
  });

  test("finds the course of a lesson", () => {
    expect(courseOf(data, "d2")).toBe("c");
    expect(courseOf(data, "ghost")).toBeUndefined();
    expect(planOf(data, "ghost")).toBeNull();
  });
});

describe("lessonContext", () => {
  test("places a lesson in its path, course and module", () => {
    expect(lessonContext(valid(), "d2")).toEqual({
      path: { id: "p", title: "P" },
      course: { id: "c", title: "c" },
      module: { id: "m2", title: "m2", kind: "practice" },
      index: 4,
      total: 5,
      xp: 20,
      moduleLessons: [
        { id: "d1", title: "d1", durationSec: 180 },
        { id: "d2", title: "d2", durationSec: 180 },
        { id: "d3", title: "d3", durationSec: 180 },
      ],
    });
  });

  test("has no path when none lists the course, and is null for an unknown lesson", () => {
    const data = { ...valid(), paths: [] };
    expect(lessonContext(data, "a")?.path).toBeNull();
    expect(lessonContext(data, "ghost")).toBeNull();
  });
});
