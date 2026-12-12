/** Checks a whole curriculum: references, structure, lengths, cycles and hours. */
import { TYPICAL_LESSON_SEC, type Course, type Curriculum, type LessonMeta, type Module } from "./schema";

export const PRACTICE_CHALLENGES = { min: 3, max: 8 } as const;
/** At least this share of a course's lessons must be of typical length. */
export const TYPICAL_SHARE = 2 / 3;

/** What a published scrim says about itself, to compare with the plan. */
export interface PublishedLesson {
  durationSec: number;
  hasChallenge: boolean;
}

export interface Report {
  errors: string[];
  warnings: string[];
  courses: { id: string; lessons: number; hours: number; declaredHours: number }[];
  paths: { id: string; hours: number; declaredHours: number }[];
}

const hours = (seconds: number) => Math.round((seconds / 3600) * 10) / 10;

export function validateCurriculum(
  data: Curriculum,
  { published = new Map<string, PublishedLesson>(), today = new Date() } = {},
): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const report: Report = { errors, warnings, courses: [], paths: [] };

  const index = <T extends { id: string }>(items: T[], what: string) => {
    const map = new Map<string, T>();
    for (const item of items) {
      if (map.has(item.id)) errors.push(`${what} "${item.id}" is defined twice`);
      map.set(item.id, item);
    }
    return map;
  };
  const lessons = index(data.lessons, "lesson");
  const modules = index(data.modules, "module");
  const courses = index(data.courses, "course");
  index(data.paths, "path");

  const secondsOf = (course: Course) =>
    course.modules.reduce(
      (sum, id) => sum + (modules.get(id)?.lessons ?? []).reduce((s, l) => s + (lessons.get(l)?.durationSec ?? 0), 0),
      0,
    );

  // Each lesson and module belongs to one place.
  const owner = (kind: string, ids: string[], parentOf: (id: string) => string | undefined, label: string) => {
    for (const id of new Set(ids)) {
      if (parentOf(id) === undefined) errors.push(`${label}: no ${kind} "${id}"`);
    }
  };
  const lessonHome = new Map<string, string>();
  for (const m of data.modules) {
    owner("lesson", m.lessons, (id) => lessons.get(id)?.id, `module "${m.id}"`);
    for (const id of m.lessons) {
      const before = lessonHome.get(id);
      if (before && before !== module.id) errors.push(`lesson "${id}" is in two modules: "${before}" and "${m.id}"`);
      lessonHome.set(id, m.id);
    }
  }
  const moduleHome = new Map<string, string>();
  for (const course of data.courses) {
    owner("module", course.modules, (id) => modules.get(id)?.id, `course "${course.id}"`);
    owner("course", course.prerequisites, (id) => courses.get(id)?.id, `course "${course.id}" prerequisites`);
    for (const id of course.modules) {
      const before = moduleHome.get(id);
      if (before && before !== course.id) errors.push(`module "${id}" is in two courses: "${before}" and "${course.id}"`);
      moduleHome.set(id, course.id);
    }
  }
  for (const path of data.paths) {
    owner("course", path.courses, (id) => courses.get(id)?.id, `path "${path.id}"`);
  }
  for (const id of lessons.keys()) if (!lessonHome.has(id)) warnings.push(`lesson "${id}" is in no module`);
  for (const id of modules.keys()) if (!moduleHome.has(id)) warnings.push(`module "${id}" is in no course`);

  for (const course of data.courses) {
    const where = `course "${course.id}"`;
    const mods = course.modules.map((id) => modules.get(id)).filter((m): m is Module => !!m);

    // Project, practice, project, practice, ...
    mods.forEach((module, i) => {
      const want = i % 2 === 0 ? "project" : "practice";
      if (module.kind !== want) {
        errors.push(`${where}: module ${i + 1} "${module.id}" is a ${module.kind} module, but a ${want} module comes here`);
      }
    });
    if (course.modules.length % 2 === 1) errors.push(`${where}: the last project module has no practice module after it`);

    for (const m of mods) {
      const metas = m.lessons.map((id) => lessons.get(id)).filter((l): l is LessonMeta => !!l);
      const at = `${where}, module "${m.id}"`;
      if (m.kind === "practice") {
        const challenges = metas.filter((l) => l.hasChallenge).length;
        if (challenges < PRACTICE_CHALLENGES.min || challenges > PRACTICE_CHALLENGES.max) {
          errors.push(`${at}: a practice module needs ${PRACTICE_CHALLENGES.min} to ${PRACTICE_CHALLENGES.max} challenges, and has ${challenges}`);
        }
        const plain = metas.filter((l) => !l.hasChallenge).map((l) => l.id);
        if (plain.length) errors.push(`${at}: practice lessons without a challenge: ${plain.join(", ")}`);
      } else {
        const last = metas.at(-1);
        if (last && !last.isMiniProject) {
          errors.push(`${at}: a project module must end with its mini-project, and "${last.id}" is not marked isMiniProject`);
        }
        const early = metas.slice(0, -1).filter((l) => l.isMiniProject).map((l) => l.id);
        if (early.length) errors.push(`${at}: the mini-project must come last, not ${early.join(", ")}`);
      }
      if (m.kind === "practice" && metas.some((l) => l.isMiniProject)) {
        errors.push(`${at}: only a project module has a mini-project`);
      }
    }

    // Most lessons are 2 to 4 minutes.
    const all = mods.flatMap((m) => m.lessons).map((id) => lessons.get(id)).filter((l): l is LessonMeta => !!l);
    const typical = all.filter((l) => l.durationSec >= TYPICAL_LESSON_SEC.min && l.durationSec <= TYPICAL_LESSON_SEC.max);
    if (all.length && typical.length / all.length < TYPICAL_SHARE) {
      errors.push(`${where}: only ${typical.length} of ${all.length} lessons last 2 to 4 minutes, and most should`);
    }

    // The declared hours cover at least the watching time.
    const watched = secondsOf(course);
    if (course.estimatedHours < hours(watched)) {
      errors.push(`${where}: estimatedHours is ${course.estimatedHours}, but the lessons alone last ${hours(watched)} hours`);
    }
    if (new Date(`${course.lastReviewed}T00:00:00Z`) > today) errors.push(`${where}: lastReviewed is in the future`);
    report.courses.push({ id: course.id, lessons: all.length, hours: hours(watched), declaredHours: course.estimatedHours });
  }

  // Prerequisites must not loop. A course that needs itself is the smallest loop.
  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string, trail: string[]) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      return errors.push(`course prerequisites form a cycle: ${[...trail.slice(trail.indexOf(id)), id].join(" -> ")}`);
    }
    state.set(id, "visiting");
    for (const next of courses.get(id)?.prerequisites ?? []) if (courses.has(next)) visit(next, [...trail, id]);
    state.set(id, "done");
  };
  for (const id of courses.keys()) visit(id, []);

  for (const path of data.paths) {
    const where = `path "${path.id}"`;
    // A course comes after the ones it needs.
    path.courses.forEach((id, i) => {
      for (const need of courses.get(id)?.prerequisites ?? []) {
        const at = path.courses.indexOf(need);
        if (at > i) errors.push(`${where}: "${id}" comes before "${need}", which it needs`);
      }
    });
    const watched = path.courses.reduce((sum, id) => sum + (courses.get(id) ? secondsOf(courses.get(id)!) : 0), 0);
    const declared = path.courses.reduce((sum, id) => sum + (courses.get(id)?.estimatedHours ?? 0), 0);
    if (path.estimatedHours < hours(watched)) {
      errors.push(`${where}: estimatedHours is ${path.estimatedHours}, but its lessons alone last ${hours(watched)} hours`);
    }
    if (path.estimatedHours < declared) {
      warnings.push(`${where}: estimatedHours (${path.estimatedHours}) is less than its courses add up to (${declared})`);
    }
    report.paths.push({ id: path.id, hours: hours(watched), declaredHours: path.estimatedHours });
  }

  // A published scrim must match what the plan says about it.
  for (const meta of data.lessons) {
    const real = published.get(meta.id);
    if (!real) continue;
    if (real.hasChallenge !== meta.hasChallenge) {
      errors.push(`lesson "${meta.id}": the plan says hasChallenge is ${meta.hasChallenge}, the scrim says ${real.hasChallenge}`);
    }
    if (real.durationSec > 5 * 60) errors.push(`lesson "${meta.id}": the published scrim lasts ${real.durationSec} s, over 5 minutes`);
    if (Math.abs(real.durationSec - meta.durationSec) > meta.durationSec * 0.25) {
      warnings.push(`lesson "${meta.id}": planned ${meta.durationSec} s, published ${real.durationSec} s`);
    }
  }
  return report;
}
