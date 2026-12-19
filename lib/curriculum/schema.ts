/**
 * The curriculum: Path -> Course -> Module -> Lesson. Each file holds one thing and
 * refers to the next level down by id. Rules that need several files at once,
 * such as alternating modules, are in validate.ts.
 */
import { z } from "zod";

export const MAX_LESSON_SEC = 5 * 60;
/** Most lessons last between these. */
export const TYPICAL_LESSON_SEC = { min: 2 * 60, max: 4 * 60 } as const;

export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, numbers and hyphens");
export const level = z.enum(["beginner", "intermediate", "advanced"]);
export const curriculumLanguage = z.enum(["javascript", "html", "css", "c", "cpp", "java", "python", "professional"]);
export type CurriculumLanguage = z.infer<typeof curriculumLanguage>;

/** A real calendar date, YYYY-MM-DD. */
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD")
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), "not a real date");

/** What the curriculum knows about a lesson. The scrim itself is a LessonScript. */
export const lessonMetaSchema = z.object({
  id: slug,
  title: z.string().min(1),
  durationSec: z
    .number()
    .int()
    .positive()
    .max(MAX_LESSON_SEC, "a lesson must not last more than 5 minutes"),
  concepts: z.array(z.string().min(1)).min(1),
  hasChallenge: z.boolean(),
  xp: z.number().int().nonnegative(),
  /** What the scrim is written in. */
  language: curriculumLanguage.default("javascript"),
  /** Difficulty of this lesson within a course that may span several levels. */
  level: level.optional(),
  teachingPlan: z.object({
    objective: z.string().min(1),
    priorKnowledge: z.array(z.string().min(1)),
    workedExample: z.string().min(1),
    guidedPractice: z.string().min(1),
    commonMistake: z.string().min(1),
    successCriteria: z.array(z.string().min(1)).min(1),
  }).optional(),
  videoPlan: z.array(z.object({
    startSec: z.number().int().nonnegative(),
    endSec: z.number().int().positive(),
    section: z.enum(["hook", "concept", "code-along", "inspect", "challenge", "recap"]),
    visual: z.string().min(1),
    narrationGoal: z.string().min(1),
    learnerAction: z.string().min(1),
  })).min(5).optional(),
  /** True for the lesson that finishes a project module's mini-project. */
  isMiniProject: z.boolean().default(false),
});

export const moduleSchema = z
  .object({
    id: slug,
    title: z.string().min(1),
    kind: z.enum(["project", "practice"]),
    summary: z.string().min(1),
    stage: z.enum(["beginner", "intermediate", "advanced", "job-ready"]).optional(),
    learningObjectives: z.array(z.string().min(1)).min(1).optional(),
    prerequisites: z.array(z.string().min(1)).optional(),
    portfolioArtifact: z.string().min(1).optional(),
    assessment: z.string().min(1).optional(),
    commonMistake: z.string().min(1).optional(),
    projectDemoUrl: z.url().optional(),
    /** Lesson ids, in the order they are taught. */
    lessons: z.array(slug).min(1),
  })
  .superRefine((module, ctx) => {
    if (module.kind === "project" && !module.projectDemoUrl) {
      ctx.addIssue({ code: "custom", path: ["projectDemoUrl"], message: "a project module needs a working demo" });
    }
    if (new Set(module.lessons).size !== module.lessons.length) {
      ctx.addIssue({ code: "custom", path: ["lessons"], message: "a lesson appears twice" });
    }
  });

export const courseSchema = z.object({
  id: slug,
  title: z.string().min(1),
  /** The language or technology taught. */
  tech: z.string().min(1),
  level,
  progression: z.string().min(1).optional(),
  jobReadyMilestone: z.string().min(1).optional(),
  estimatedHours: z.number().positive(),
  whoItsFor: z.string().min(1),
  whatYoullBuild: z.array(z.string().min(1)).min(1),
  learningObjectives: z.array(z.string().min(1)).min(1),
  /** Course ids. */
  prerequisites: z.array(slug),
  /** Module ids, in order. */
  modules: z.array(slug).min(1),
  tags: z.array(z.enum(["new", "hot", "popular", "updated"])).default([]),
  lastReviewed: isoDate,
  techVersion: z.string().min(1),
  /** Where a course covers a university syllabus. */
  syllabusMap: z
    .array(z.object({ university: z.string().min(1), subjectCode: z.string().min(1), units: z.array(z.string().min(1)).min(1) }))
    .optional(),
});

export const pathSchema = z.object({
  id: slug,
  title: z.string().min(1),
  tagline: z.string().min(1),
  targetRole: z.string().min(1),
  level,
  estimatedHours: z.number().positive(),
  /** Course ids, in the order to take them. */
  courses: z.array(slug).min(1),
  outcomes: z.array(z.string().min(1)).min(1),
  prerequisites: z.array(z.string().min(1)),
});

export type LessonMeta = z.infer<typeof lessonMetaSchema>;
export type Module = z.infer<typeof moduleSchema>;
export type Course = z.infer<typeof courseSchema>;
export type Path = z.infer<typeof pathSchema>;

/** Everything, loaded and parsed. */
export interface Curriculum {
  paths: Path[];
  courses: Course[];
  modules: Module[];
  lessons: LessonMeta[];
}
