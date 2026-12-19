import { describe, expect, it } from "vitest";
import type { Plan } from "@/lib/curriculum/plan";
import { emptyJourney, markDone, markStarted } from "@/lib/player/journey";
import type { CourseCard, ScrimCard } from "./catalog";
import { countsOf, entriesOf, filterEntries, inTab, sortEntries } from "./dashboard-items";

const lesson = (id: string) => ({ id, title: id, level: "beginner" as const, language: "javascript" as const, summary: "", durationSec: 120 });
const plan = (id: string, ...ids: string[]): Plan => ({ id, title: id, description: "", modules: [{ id: `${id}-m`, title: "m", kind: "project", lessons: ids.map(lesson) }] });
const card = (id: string, over: Partial<CourseCard> = {}): CourseCard => ({
  id, title: id, topic: "JavaScript", level: "beginner", hours: 2, modules: 1, lessons: 1, tags: [], blurb: `about ${id}`, paths: [], lessonIds: [`${id}1`], readyIds: [`${id}1`], firstLesson: `${id}1`, addedAt: "2026-01-01", popularity: 10, ...over,
});
const scrim = (id: string, over: Partial<ScrimCard> = {}): ScrimCard => ({ id, title: `Scrim ${id}`, topic: "Variables", code: ["let a = 1;"], file: "index.js", author: "CodeScrim AI", updatedAt: "2026-06-01T00:00:00Z", ...over });

const cards = [card("alpha", { addedAt: "2026-03-01", popularity: 5 }), card("beta", { addedAt: "2026-02-01", popularity: 50 })];
const plans = { alpha: plan("alpha", "alpha1"), beta: plan("beta", "beta1") };
const scrims = [scrim("s1")];

describe("entriesOf and tabs", () => {
  it("puts everything in Discover for a new learner", () => {
    const e = entriesOf(cards, plans, scrims, emptyJourney);
    expect(countsOf(e)).toEqual({ recent: 0, discover: 3, started: 0, completed: 0 });
  });
  it("moves a played course and a played scrim by their state", () => {
    const j = markDone(markStarted(markStarted(emptyJourney, "alpha1"), "s1"), "s1");
    const e = entriesOf(cards, plans, scrims, j);
    expect(e.map((x) => [x.key, x.status])).toEqual([["course:alpha", "started"], ["course:beta", "new"], ["scrim:s1", "completed"]]);
    expect(countsOf(e)).toEqual({ recent: 2, discover: 1, started: 1, completed: 1 });
    expect(e.filter((x) => inTab(x, "recent")).map((x) => x.key)).toEqual(["course:alpha", "scrim:s1"]);
  });
});

describe("sortEntries", () => {
  const j = markStarted(markStarted(emptyJourney, "beta1"), "alpha1");
  const e = entriesOf(cards, plans, scrims, j);
  it("Last interacted puts what was played last first", () => {
    expect(sortEntries(e, "recent").map((x) => x.key).slice(0, 2)).toEqual(["course:alpha", "course:beta"]);
  });
  it("Newest orders by date", () => {
    expect(sortEntries(e, "newest").map((x) => x.key)).toEqual(["scrim:s1", "course:alpha", "course:beta"]);
  });
  it("Popular orders by popularity", () => {
    expect(sortEntries(e, "popular").map((x) => x.key)).toEqual(["course:beta", "course:alpha", "scrim:s1"]);
  });
  it("does not change the list it is given", () => {
    const before = e.map((x) => x.key);
    sortEntries(e, "popular");
    expect(e.map((x) => x.key)).toEqual(before);
  });
});

describe("filterEntries", () => {
  const e = entriesOf(cards, plans, scrims, emptyJourney);
  it("keeps everything for a blank filter", () => expect(filterEntries(e, "  ")).toHaveLength(3));
  it("needs every word", () => {
    expect(filterEntries(e, "about alpha").map((x) => x.key)).toEqual(["course:alpha"]);
    expect(filterEntries(e, "scrim public").map((x) => x.key)).toEqual(["scrim:s1"]);
    expect(filterEntries(e, "python")).toEqual([]);
  });
});
