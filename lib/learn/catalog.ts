/** What the catalogue, dashboard and course pages show, built from the curriculum. */
import { loadCurriculum } from "@/lib/curriculum/load";
import { planOf, type Plan } from "@/lib/curriculum/plan";
import { compile } from "@/lib/lesson/compile";
import { lessonIds, lessonUpdatedAt, loadLesson } from "@/lib/lesson/load";
import { stateAt } from "@/lib/lesson/state";
import type { SearchItem } from "./search";
import type { Course, Path } from "@/lib/curriculum/schema";

export interface CourseCard {
  id: string;
  title: string;
  topic: string;
  level: Course["level"];
  hours: number;
  modules: number;
  lessons: number;
  tags: Course["tags"];
  blurb: string;
  /** Titles of the paths this course is part of. */
  paths: string[];
  /** Lesson ids, for progress. */
  lessonIds: string[];
  /** The lessons that exist as scrims today. The rest are planned. */
  readyIds: string[];
  firstLesson: string | null;
  /** When the course was last reviewed, as a date. Used for "Newest". */
  addedAt: string;
  /** Higher is more popular. There are no learner counts yet, so tags and size stand in. */
  popularity: number;
}

export function loadCatalog() {
  const { curriculum } = loadCurriculum();
  const plans = new Map<string, Plan>();
  const published = new Set(lessonIds());
  const cards: CourseCard[] = curriculum.courses.flatMap((course) => {
    const plan = planOf(curriculum, course.id);
    if (!plan) return [];
    plans.set(course.id, plan);
    const lessons = plan.modules.flatMap((m) => m.lessons);
    return [
      {
        id: course.id,
        title: course.title,
        topic: course.tech,
        level: course.level,
        hours: course.estimatedHours,
        modules: plan.modules.length,
        lessons: lessons.length,
        tags: course.tags,
        blurb: course.whoItsFor,
        paths: curriculum.paths.filter((p) => p.courses.includes(course.id)).map((p) => p.title),
        lessonIds: lessons.map((l) => l.id),
        readyIds: lessons.filter((l) => published.has(l.id)).map((l) => l.id),
        firstLesson: lessons[0]?.id ?? null,
        addedAt: course.lastReviewed,
        popularity: (course.tags.includes("hot") ? 1000 : 0) + (course.tags.includes("popular") ? 500 : 0) + lessons.length,
      },
    ];
  });
  return { curriculum, plans, cards };
}

export const topicsOf = (cards: CourseCard[]) => {
  const byTopic = new Map<string, CourseCard[]>();
  for (const card of cards) byTopic.set(card.topic, [...(byTopic.get(card.topic) ?? []), card]);
  return [...byTopic].map(([topic, courses]) => ({ topic, courses }));
};

export interface PathCard {
  id: string;
  title: string;
  tagline: string;
  level: Path["level"];
  hours: number;
  role: string;
  courses: number;
  outcomes: string[];
}

export const pathCards = (paths: Path[]): PathCard[] =>
  paths.map((p) => ({ id: p.id, title: p.title, tagline: p.tagline, level: p.level, hours: p.estimatedHours, role: p.targetRole, courses: p.courses.length, outcomes: p.outcomes }));

export interface ScrimCard {
  id: string;
  title: string;
  topic: string;
  /** The first lines of the code the lesson ends with, for the preview. */
  code: string[];
  /** The file those lines come from, for the preview header and its syntax colours. */
  file: string;
  author: string;
  updatedAt: string;
}

/** The published lessons, shown on their own as scrims. */
export function loadScrims(): ScrimCard[] {
  return lessonIds().flatMap((id) => {
    const lesson = loadLesson(id);
    const updatedAt = lessonUpdatedAt(id);
    if (!lesson || !updatedAt) return [];
    // Lessons start from a blank file and the teacher types, so the preview is the finished code.
    const timeline = compile(lesson);
    const file = lesson.files[0].path;
    const finished = stateAt(timeline, lesson.files, timeline.durationMs).files.get(file) ?? "";
    const code = finished.split("\n").filter((line) => line.trim()).slice(0, 5);
    return [{ id, title: lesson.title, topic: lesson.topic, code, file, author: "CodeScrim AI", updatedAt }];
  });
}

const PAGES: [string, string, string, string][] = [
  ["Home", "/", "Your dashboard and progress", "dashboard continue progress"],
  ["Topics", "/topics", "Browse by subject", "subjects"],
  ["Courses", "/courses", "All courses", "catalogue catalog"],
  ["Career Paths", "/paths", "Routes to a role", "roles jobs"],
  ["Ask AI", "/ask", "Beta", "help assistant"],
  ["Teams", "/teams", "Learning in groups", "classroom"],
  ["Docs", "/docs", "How CodeScrim works", "help shortcuts keyboard"],
  ["Roadmap", "/roadmap", "What is planned", "upcoming"],
  ["Support", "/support", "Pricing and help", "pricing free contact community"],
];

/** Everything the command palette can open. */
export function searchIndex(cards: CourseCard[], plans: Map<string, Plan>): SearchItem[] {
  const items: SearchItem[] = [];
  for (const card of cards) {
    items.push({ id: `course:${card.id}`, kind: "course", title: card.title, hint: `${card.topic} · ${card.lessons} lessons`, href: `/course/${card.id}`, keywords: card.tags.join(" ") });
    const plan = plans.get(card.id);
    const ready = new Set(card.readyIds);
    for (const section of plan?.modules ?? []) {
      for (const lesson of section.lessons) {
        items.push({
          id: `lesson:${lesson.id}`,
          kind: "lesson",
          title: lesson.title,
          hint: ready.has(lesson.id) ? `${card.title} · ${section.title}` : `${card.title} · coming soon`,
          href: ready.has(lesson.id) ? `/lesson/${lesson.id}` : `/course/${card.id}`,
          keywords: lesson.summary,
        });
      }
    }
  }
  for (const { topic, courses } of topicsOf(cards)) {
    items.push({ id: `topic:${topic}`, kind: "topic", title: topic, hint: `${courses.length} ${courses.length === 1 ? "course" : "courses"}`, href: `/topics#${topic.toLowerCase()}` });
  }
  for (const [title, href, hint, keywords] of PAGES) items.push({ id: `page:${href}`, kind: "page", title, hint, href, keywords });
  return items;
}
