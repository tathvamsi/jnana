/** The curriculum as the Studio and the course page use it: lessons in order, with briefs. */
import type { Curriculum, Module } from "./schema";

export interface PlannedLesson {
  id: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced";
  language: "javascript" | "html" | "css";
  summary: string;
  durationSec: number;
}

export interface Plan {
  id: string;
  title: string;
  description: string;
  modules: { id: string; title: string; kind: Module["kind"]; summary?: string; lessons: PlannedLesson[] }[];
}

export function planOf(data: Curriculum, courseId: string): Plan | null {
  const course = data.courses.find((c) => c.id === courseId);
  if (!course) return null;
  const lessons = new Map(data.lessons.map((l) => [l.id, l]));
  return {
    id: course.id,
    title: course.title,
    description: course.whoItsFor,
    modules: course.modules.flatMap((id) => {
      const found = data.modules.find((m) => m.id === id);
      if (!found) return [];
      return [
        {
          id: found.id,
          title: found.title,
          kind: found.kind,
          summary: found.summary,
          lessons: found.lessons.flatMap((lessonId) => {
            const l = lessons.get(lessonId);
            return l
              ? [{ id: l.id, title: l.title, level: course.level, language: l.language, summary: `Teaches: ${l.concepts.join(", ")}.`, durationSec: l.durationSec }]
              : [];
          }),
        },
      ];
    }),
  };
}

export const planLessons = (plan: Plan) => plan.modules.flatMap((m) => m.lessons);

/** The first course that contains a lesson. */
export const courseOf = (data: Curriculum, lessonId: string) =>
  data.courses.find((c) => planOf(data, c.id)?.modules.some((m) => m.lessons.some((l) => l.id === lessonId)))?.id;

const KIND_NOTE = {
  project:
    "This lesson belongs to a project module: the learner builds one small, working project over several lessons.",
  practice:
    "This lesson belongs to a practice module: a short drill. Teach almost nothing new. The challenge is the point, and it should be small.",
} as const;

/** What the writer is told about one planned lesson, and where it sits. */
export function briefFor(plan: Plan, lessonId: string) {
  const all = planLessons(plan);
  const index = all.findIndex((l) => l.id === lessonId);
  if (index < 0) return null;
  const lesson = all[index];
  const section = plan.modules.find((m) => m.lessons.some((l) => l.id === lessonId))!;
  const position = section.lessons.findIndex((l) => l.id === lessonId);
  const next = all[index + 1];
  const before = all.slice(0, index).map((l) => l.title);
  const finishes = section.kind === "project" && position === section.lessons.length - 1;

  const lines = [
    `This is lesson ${index + 1} of ${all.length} in the course "${plan.title}", in the module "${section.title}".`,
    KIND_NOTE[section.kind],
    finishes
      ? `It is the last lesson of the module: the learner finishes the working mini-project "${section.title.replace(/^Project: /, "")}" here, using what the module taught.`
      : "",
    lesson.summary,
    before.length
      ? `Learners have already seen: ${before.slice(-6).join(", ")}. Use only what they know, and do not re-teach it.`
      : "This is the first lesson. Learners know nothing yet.",
    next
      ? `After the challenge, close by recalling what they learned, then say the next lesson is "${next.title}" and what it will let them do.`
      : "This is the last lesson. After the challenge, recall what they learned and say what they can build now.",
  ].filter(Boolean);
  return { topic: lesson.title, level: lesson.level, language: lesson.language, brief: lines.join("\n") };
}

export interface LessonContext {
  path: { id: string; title: string } | null;
  course: { id: string; title: string };
  module: { id: string; title: string; kind: Module["kind"] };
  /** 1-based position in the course, and how many lessons it has. */
  index: number;
  total: number;
  xp: number;
  /** The lessons of the same module, in order, for the strip on the lesson splash. */
  moduleLessons: { id: string; title: string; durationSec: number }[];
}

/** Where a lesson sits, for the player's top bar. Null if the curriculum does not list it. */
export function lessonContext(data: Curriculum, lessonId: string): LessonContext | null {
  const courseId = courseOf(data, lessonId);
  const plan = courseId ? planOf(data, courseId) : null;
  const course = data.courses.find((c) => c.id === courseId);
  if (!plan || !course) return null;
  const all = planLessons(plan);
  const section = plan.modules.find((m) => m.lessons.some((l) => l.id === lessonId))!;
  const path = data.paths.find((p) => p.courses.includes(course.id));
  return {
    path: path ? { id: path.id, title: path.title } : null,
    course: { id: course.id, title: course.title },
    module: { id: section.id, title: section.title, kind: section.kind },
    index: all.findIndex((l) => l.id === lessonId) + 1,
    total: all.length,
    xp: data.lessons.find((l) => l.id === lessonId)?.xp ?? 0,
    moduleLessons: section.lessons.map((l) => ({ id: l.id, title: l.title, durationSec: l.durationSec })),
  };
}
