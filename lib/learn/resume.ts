/** What the "Continue where you left off" card shows: the lesson to resume, or a first lesson for a new learner. */
import type { CourseCard } from "./catalog";
import type { Entry } from "./dashboard-items";
import { courseProgress, nextLesson, type Journey } from "@/lib/player/journey";

export interface Resume {
  kind: "resume" | "start";
  card: CourseCard;
  lesson: { id: string; title: string };
  /** Whether the lesson exists as a scrim yet. When not, the button opens the course. */
  playable: boolean;
  percent: number;
}

export function pickResume(entries: Entry[], journey: Journey): Resume | null {
  const courses = entries.filter((e): e is Extract<Entry, { kind: "course" }> => e.kind === "course");
  const started = courses
    .filter((e) => e.status === "started" && nextLesson(e.plan, journey))
    .sort((a, b) => b.recency - a.recency)[0];
  if (started) {
    const lesson = nextLesson(started.plan, journey)!;
    return { kind: "resume", card: started.card, lesson: { id: lesson.id, title: lesson.title }, playable: started.card.readyIds.includes(lesson.id), percent: courseProgress(started.plan, journey).percent };
  }
  const first = courses.find((e) => e.status === "new" && e.card.readyIds.length > 0);
  if (!first) return null;
  const lesson = first.plan.modules.flatMap((m) => m.lessons).find((l) => first.card.readyIds.includes(l.id));
  return lesson ? { kind: "start", card: first.card, lesson: { id: lesson.id, title: lesson.title }, playable: true, percent: 0 } : null;
}
