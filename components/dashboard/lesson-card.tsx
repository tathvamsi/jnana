import Link from "next/link";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { TechMark } from "@/components/codescrim/tech-mark";
import { CodePreview } from "./code-preview";
import type { CourseCard, ScrimCard } from "@/lib/learn/catalog";
import styles from "./dashboard.module.css";

export interface LessonCardProps {
  title: string;
  href: string;
  topic: string;
  code: readonly string[];
  filename: string;
  author: string;
  updatedAt: string;
  duration: string;
  level: string;
  isFree?: boolean;
  isNew?: boolean;
  course?: CourseCard;
}

export function LessonCard({ title, href, topic, code, filename, author, updatedAt, duration, level, isFree = true, isNew = false }: LessonCardProps) {
  return (
    <article className={styles.lessonCard}>
      <CodePreview lines={code} filename={filename} compact />
      <section className={styles.lessonBody}>
        <header className={styles.lessonTitleRow}>
          <TechMark topic={topic} size={28} neutral />
          <h3><Link href={href}>{title}</Link></h3>
        </header>
        <span className={styles.badgeRow}>
          {isFree && <Badge variant="neutral" label="FREE" />}
          {isNew && <Badge variant="info" label="NEW" />}
          <Badge variant="neutral" label="PUBLIC" />
        </span>
        <footer className={styles.lessonMeta}>
          <Avatar name={author} size="sm" tooltip={false} />
          <span>{author}</span><span aria-hidden="true">·</span><time>{updatedAt}</time><span>{duration}</span><span>{level}</span>
        </footer>
        <Link className={styles.lessonStart} href={href}>Start</Link>
      </section>
    </article>
  );
}

export function lessonCardFromScrim(scrim: ScrimCard): LessonCardProps {
  return { title: scrim.title, href: `/lesson/${scrim.id}`, topic: scrim.topic, code: scrim.code, filename: scrim.file, author: scrim.author, updatedAt: scrim.updatedAt, duration: "5 min", level: "Beginner", isNew: false };
}

export function courseLessonCard(course: CourseCard): LessonCardProps {
  return { title: course.title, href: `/course/${course.id}`, topic: course.topic, code: ["const idea = 'learn by building';", "const project = create(idea);", "console.log(project);"], filename: "index.js", author: "CodeScrim", updatedAt: course.addedAt, duration: `${course.hours} hrs`, level: course.level, isFree: false, isNew: course.tags.includes("new"), course };
}
