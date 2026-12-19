/** The curriculum as the Studio and the course page use it: lessons in order, with briefs. */
import type { Curriculum, CurriculumLanguage, LessonMeta, Module } from "./schema";
import type { LessonScript } from "../lesson/script";

export interface PlannedLesson {
  id: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced";
  language: CurriculumLanguage;
  summary: string;
  durationSec: number;
  teachingPlan?: LessonMeta["teachingPlan"];
  videoPlan?: LessonMeta["videoPlan"];
}

/** Languages that can be shown in the scrim editor. Non-web languages use narrated, non-executable walkthroughs. */
const SCRIM_LANGUAGES: ReadonlySet<string> = new Set(["javascript", "html", "css", "c", "cpp", "java", "python"]);
export function isScrimLanguage(language: CurriculumLanguage): language is LessonScript["language"] {
  return SCRIM_LANGUAGES.has(language);
}

export interface Plan {
  id: string;
  title: string;
  description: string;
  progression?: string;
  jobReadyMilestone?: string;
  modules: {
    id: string;
    title: string;
    kind: Module["kind"];
    summary: string;
    stage?: Module["stage"];
    learningObjectives?: Module["learningObjectives"];
    prerequisites?: Module["prerequisites"];
    portfolioArtifact?: Module["portfolioArtifact"];
    assessment?: Module["assessment"];
    commonMistake?: Module["commonMistake"];
    lessons: PlannedLesson[];
  }[];
}

export function planOf(data: Curriculum, courseId: string): Plan | null {
  const course = data.courses.find((c) => c.id === courseId);
  if (!course) return null;
  const lessons = new Map(data.lessons.map((l) => [l.id, l]));
  return {
    id: course.id,
    title: course.title,
    description: course.whoItsFor,
    progression: course.progression,
    jobReadyMilestone: course.jobReadyMilestone,
    modules: course.modules.flatMap((id) => {
      const found = data.modules.find((m) => m.id === id);
      if (!found) return [];
      return [
        {
          id: found.id,
          title: found.title,
          kind: found.kind,
          summary: found.summary,
          stage: found.stage,
          learningObjectives: found.learningObjectives,
          prerequisites: found.prerequisites,
          portfolioArtifact: found.portfolioArtifact,
          assessment: found.assessment,
          commonMistake: found.commonMistake,
          lessons: found.lessons.flatMap((lessonId) => {
            const l = lessons.get(lessonId);
            return l
              ? [{ id: l.id, title: l.title, level: l.level ?? course.level, language: l.language, summary: `Teaches: ${l.concepts.join(", ")}.`, durationSec: l.durationSec, teachingPlan: l.teachingPlan, videoPlan: l.videoPlan }]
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
  const executable = ["javascript", "html", "css"].includes(lesson.language);
  const videoPrompt = lesson.videoPlan?.length
    ? `Lesson-specific video creation prompt (${lesson.durationSec}s): Follow this storyboard in order: ${lesson.videoPlan.map((beat) => `${beat.startSec}-${beat.endSec}s ${beat.section}: show ${beat.visual}; narration should ${beat.narrationGoal}; learner action: ${beat.learnerAction}`).join(" | ")}${executable ? "" : " Use a matching source file and treat learner actions as pause-and-try moments; do not add run actions or auto-checked challenges."}`
    : `Lesson-specific video creation prompt (${lesson.durationSec}s): Open with a concrete question about ${lesson.title}. Explain ${lesson.teachingPlan?.objective ?? lesson.summary} in short, spoken teaching beats. Demonstrate ${lesson.teachingPlan?.workedExample ?? lesson.summary} in the editor, pausing so the learner can predict the result. Guide the learner through ${lesson.teachingPlan?.guidedPractice ?? "one small code change"}. ${executable ? `Include a challenge based on ${lesson.teachingPlan?.successCriteria.join("; ") ?? lesson.summary}.` : "End with a pause-and-try task based on the lesson objectives; do not include a run action or auto-checked challenge."} Close by recapping the idea and checking for ${lesson.teachingPlan?.commonMistake ?? "the most likely misunderstanding"}. Keep narration conversational and make every spoken instruction match a visible editor or preview change.`;

  const lines = [
    `This is lesson ${index + 1} of ${all.length} in the course "${plan.title}", in the module "${section.title}".`,
    KIND_NOTE[section.kind],
    `Module plan (${section.title}): ${section.summary}`,
    section.learningObjectives?.length ? `Module outcomes: ${section.learningObjectives.join("; ")}` : "",
    section.prerequisites?.length ? `Prerequisites: ${section.prerequisites.join("; ")}` : "",
    section.portfolioArtifact ? `Portfolio artifact: ${section.portfolioArtifact}` : "",
    section.assessment ? `Assessment: ${section.assessment}` : "",
    section.commonMistake ? `Avoid this common mistake: ${section.commonMistake}` : "",
    finishes
      ? `It is the last lesson of the module: the learner finishes the working mini-project "${section.title.replace(/^Project: /, "")}" here, using what the module taught.`
      : "",
    lesson.summary,
    lesson.teachingPlan
      ? `Teaching objective: ${lesson.teachingPlan.objective}\nPrior knowledge: ${lesson.teachingPlan.priorKnowledge.join("; ")}\nWorked example: ${lesson.teachingPlan.workedExample}\nGuided practice: ${lesson.teachingPlan.guidedPractice}\nCommon mistake: ${lesson.teachingPlan.commonMistake}\nSuccess criteria: ${lesson.teachingPlan.successCriteria.join("; ")}`
      : "",
    videoPrompt,
    before.length
      ? `Learners have already seen: ${before.slice(-6).join(", ")}. Use only what they know, and do not re-teach it.`
      : "This is the first lesson. Learners know nothing yet.",
    next
      ? `${executable ? "After the challenge" : "After the pause-and-try task"}, close by recalling what they learned, then say the next lesson is "${next.title}" and what it will let them do.`
      : `This is the last lesson. After ${executable ? "the challenge" : "the pause-and-try task"}, recall what they learned and say what they can build now.`,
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
