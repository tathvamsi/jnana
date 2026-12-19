import Link from "next/link";
import { Icon } from "@/components/shell/icons";
import { TechMark } from "@/components/codescrim/tech-mark";
import { ProgressBar } from "./progress-bar";
import type { CourseCard } from "@/lib/learn/catalog";
import type { Plan } from "@/lib/curriculum/plan";
import type { Journey } from "@/lib/player/journey";
import { courseProgress, nextLesson } from "@/lib/player/journey";
import styles from "./dashboard.module.css";

export interface CourseRowProps {
  course: CourseCard;
  plan: Plan;
  journey: Journey;
  lastActive: string;
}

export function CourseRow({ course, plan, journey, lastActive }: CourseRowProps) {
  const progress = courseProgress(plan, journey);
  const modulesDone = plan.modules.filter((module) => module.lessons.length > 0 && module.lessons.every((lesson) => journey.lessons[lesson.id] === "done")).length;
  const next = nextLesson(plan, journey);
  const nextHref = next && course.readyIds.includes(next.id) ? `/lesson/${next.id}` : `/course/${course.id}`;
  return (
    <article className={styles.courseRow}>
      <Link href={`/course/${course.id}`} className={styles.courseRowLink} aria-label={`Open ${course.title}`}>
        <TechMark topic={course.topic} size={44} neutral />
        <span className={styles.courseRowTitle}>{course.title}</span>
      </Link>
      <span className={styles.courseProgress}>
        <ProgressBar value={progress.percent} label={`${course.title} progress`} />
        <span>{modulesDone} of {plan.modules.length} modules</span>
      </span>
      <span className={styles.courseActive}>{lastActive}</span>
      {next && <Link className={styles.courseContinue} href={nextHref}><Icon name="play" size={14} />Continue</Link>}
    </article>
  );
}
