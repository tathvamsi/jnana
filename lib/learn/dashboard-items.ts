/** What the dashboard lists: courses and scrims, the tab each belongs in, and how they sort and filter. */
import type { Plan } from "@/lib/curriculum/plan";
import { courseLessons, courseStatus, type Journey } from "@/lib/player/journey";
import type { CourseCard, ScrimCard } from "./catalog";
import type { Sort, Tab } from "./dashboard-query";

export type Status = "new" | "started" | "completed";

interface Base {
  key: string;
  status: Status;
  /** Position of the most recent lesson played, or -1. Bigger is more recent. */
  recency: number;
  addedAt: string;
  popularity: number;
  /** Lower-case text the filter looks in. */
  text: string;
}
export type Entry =
  | (Base & { kind: "course"; card: CourseCard; plan: Plan })
  | (Base & { kind: "scrim"; scrim: ScrimCard });

export function entriesOf(cards: CourseCard[], plans: Record<string, Plan>, scrims: ScrimCard[], journey: Journey): Entry[] {
  const courses = cards.flatMap((card): Entry[] => {
    const plan = plans[card.id];
    if (!plan) return [];
    return [
      {
        kind: "course",
        key: `course:${card.id}`,
        card,
        plan,
        status: courseStatus(plan, journey),
        recency: Math.max(-1, ...courseLessons(plan).map((l) => journey.order.indexOf(l.id))),
        addedAt: card.addedAt,
        popularity: card.popularity,
        text: `${card.title} ${card.topic} ${card.level} ${card.tags.join(" ")} ${card.blurb}`.toLowerCase(),
      },
    ];
  });
  const singles = scrims.map((scrim): Entry => {
    const state = journey.lessons[scrim.id];
    return {
      kind: "scrim",
      key: `scrim:${scrim.id}`,
      scrim,
      status: state === "done" ? "completed" : state === "started" ? "started" : "new",
      recency: journey.order.indexOf(scrim.id),
      addedAt: scrim.updatedAt,
      // A single lesson is small next to a course, so it ranks after courses of the same tags.
      popularity: 1,
      text: `${scrim.title} ${scrim.topic} ${scrim.author} scrim public`.toLowerCase(),
    };
  });
  return [...courses, ...singles];
}

/** A started or finished item is also Recent. Everything untouched is in Discover. */
export function inTab(entry: Entry, tab: Tab): boolean {
  switch (tab) {
    case "recent":
      return entry.status !== "new";
    case "discover":
      return entry.status === "new";
    case "started":
      return entry.status === "started";
    case "completed":
      return entry.status === "completed";
  }
}

export const countsOf = (entries: Entry[]): Record<Tab, number> => ({
  recent: entries.filter((e) => inTab(e, "recent")).length,
  discover: entries.filter((e) => inTab(e, "discover")).length,
  started: entries.filter((e) => inTab(e, "started")).length,
  completed: entries.filter((e) => inTab(e, "completed")).length,
});

/** Courses come before scrims on a tie, then by name, so the order never jumps about. */
export function sortEntries(entries: Entry[], sort: Sort): Entry[] {
  const by: Record<Sort, (a: Entry, b: Entry) => number> = {
    recent: (a, b) => b.recency - a.recency || b.addedAt.localeCompare(a.addedAt),
    newest: (a, b) => b.addedAt.localeCompare(a.addedAt),
    popular: (a, b) => b.popularity - a.popularity,
  };
  return [...entries].sort((a, b) => by[sort](a, b) || (a.kind === b.kind ? a.key.localeCompare(b.key) : a.kind === "course" ? -1 : 1));
}

export function filterEntries(entries: Entry[], query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length === 0 ? entries : entries.filter((e) => words.every((w) => e.text.includes(w)));
}
