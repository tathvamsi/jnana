/**
 * Which lessons the learner has started and finished, kept in localStorage.
 * Pure steps first, then a store around them. The dashboard, the catalogue and
 * the course page all read progress from here.
 */
import type { Plan, PlannedLesson } from "@/lib/curriculum/plan";

export interface Journey {
  /** Lesson id to how far the learner got. A lesson that is absent was never played. */
  lessons: Record<string, "started" | "done">;
  /** The lesson played most recently. */
  last: string | null;
  /** Order in which lessons were first played, oldest first. Used to rank "recent". */
  order: string[];
  /** The day (YYYY-MM-DD) each finished lesson was finished, for the daily goal. */
  days: Record<string, string>;
}

export const emptyJourney: Journey = { lessons: {}, last: null, order: [], days: {} };

/** The daily goal: one finished lesson a day. */
export const DAILY_GOAL_LESSONS = 1;

export const finishedOn = (journey: Journey, day: string) => Object.values(journey.days).filter((d) => d === day).length;

const touch = (order: string[], id: string) => [...order.filter((o) => o !== id), id];

/** The learner pressed play. A finished lesson stays finished. */
export function markStarted(journey: Journey, lessonId: string): Journey {
  if (journey.last === lessonId && journey.lessons[lessonId]) return journey;
  return {
    lessons: { ...journey.lessons, [lessonId]: journey.lessons[lessonId] ?? "started" },
    last: lessonId,
    order: touch(journey.order, lessonId),
    days: journey.days,
  };
}

export function markDone(journey: Journey, lessonId: string, day?: string): Journey {
  if (journey.lessons[lessonId] === "done") return journey;
  return {
    lessons: { ...journey.lessons, [lessonId]: "done" },
    last: lessonId,
    order: touch(journey.order, lessonId),
    days: day ? { ...journey.days, [lessonId]: day } : journey.days,
  };
}

export function parseJourney(value: unknown): Journey {
  const v = value as Partial<Journey> | null;
  if (typeof v !== "object" || v === null || typeof v.lessons !== "object" || v.lessons === null) {
    return emptyJourney;
  }
  const lessons: Journey["lessons"] = {};
  for (const [id, state] of Object.entries(v.lessons)) {
    if (state === "started" || state === "done") lessons[id] = state;
  }
  const order = Array.isArray(v.order) ? v.order.filter((o): o is string => typeof o === "string" && o in lessons) : [];
  const days: Journey["days"] = {};
  for (const [id, day] of Object.entries(v.days ?? {})) {
    if (lessons[id] === "done" && typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) days[id] = day;
  }
  return { lessons, last: typeof v.last === "string" && v.last in lessons ? v.last : null, order, days };
}

export interface Progress {
  done: number;
  total: number;
  /** Whole number, 0 to 100. */
  percent: number;
}

const progressOf = (lessons: { id: string }[], journey: Journey): Progress => {
  const done = lessons.filter((l) => journey.lessons[l.id] === "done").length;
  const total = lessons.length;
  return { done, total, percent: total === 0 ? 0 : Math.floor((done / total) * 100) };
};

export const courseLessons = (plan: Plan): PlannedLesson[] => plan.modules.flatMap((m) => m.lessons);
export const courseProgress = (plan: Plan, journey: Journey) => progressOf(courseLessons(plan), journey);
export const moduleProgress = (module: Plan["modules"][number], journey: Journey) => progressOf(module.lessons, journey);

export const courseStatus = (plan: Plan, journey: Journey): "new" | "started" | "completed" => {
  const lessons = courseLessons(plan);
  if (lessons.length > 0 && lessons.every((l) => journey.lessons[l.id] === "done")) return "completed";
  return lessons.some((l) => journey.lessons[l.id]) ? "started" : "new";
};

/** Where "Continue" goes: the lesson played last if unfinished, else the first unfinished one. */
export function nextLesson(plan: Plan, journey: Journey): PlannedLesson | null {
  const lessons = courseLessons(plan);
  const last = lessons.find((l) => l.id === journey.last);
  if (last && journey.lessons[last.id] === "started") return last;
  return lessons.find((l) => journey.lessons[l.id] !== "done") ?? null;
}

export type LibraryTab = "Recent" | "Discover" | "Started" | "Completed";

/** Which courses each dashboard tab lists. A course can be in Recent and Started at once. */
export function library(plans: Plan[], journey: Journey): Record<LibraryTab, Plan[]> {
  const recency = (plan: Plan) => Math.max(-1, ...courseLessons(plan).map((l) => journey.order.indexOf(l.id)));
  const status = new Map(plans.map((p) => [p.id, courseStatus(p, journey)]));
  const touched = plans.filter((p) => status.get(p.id) !== "new");
  return {
    Recent: [...touched].sort((a, b) => recency(b) - recency(a)),
    Discover: plans.filter((p) => status.get(p.id) === "new"),
    Started: plans.filter((p) => status.get(p.id) === "started"),
    Completed: plans.filter((p) => status.get(p.id) === "completed"),
  };
}

type Backend = Pick<Storage, "getItem" | "setItem">;
export const journeyKey = "codescrim:journey";

/** A store React can subscribe to. `load` returns the same object until something changes. */
export function createJourneyStore(storage: () => Backend) {
  let current: Journey | undefined;
  const listeners = new Set<() => void>();
  const load = (): Journey => {
    if (!current) {
      try {
        current = parseJourney(JSON.parse(storage().getItem(journeyKey) ?? "null"));
      } catch {
        current = emptyJourney;
      }
    }
    return current;
  };
  const change = (step: (journey: Journey) => Journey) => {
    const next = step(load());
    if (next === current) return;
    current = next;
    try {
      storage().setItem(journeyKey, JSON.stringify(next));
    } catch {}
    listeners.forEach((listener) => listener());
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      // Another tab changed it.
      const onStorage = (event: StorageEvent) => {
        if (event.key !== journeyKey) return;
        current = undefined;
        listener();
      };
      if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
      };
    },
    load,
    started: (lessonId: string) => change((j) => markStarted(j, lessonId)),
    done: (lessonId: string, day?: string) => change((j) => markDone(j, lessonId, day)),
  };
}
