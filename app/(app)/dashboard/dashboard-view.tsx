"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@/components/shell/icons";
import { useJourney } from "@/components/learning/use-journey";
import { useProfile } from "@/components/learning/use-profile";
import { courseProgress, courseStatus, type Journey } from "@/lib/player/journey";
import type { Plan } from "@/lib/curriculum/plan";
import type { CourseCard, ScrimCard } from "@/lib/learn/catalog";
import { entriesOf, type Entry } from "@/lib/learn/dashboard-items";
import { pickResume } from "@/lib/learn/resume";
import { useDashboardMockData } from "@/components/dashboard/mock-data";
import { ProgressRing } from "@/components/dashboard/progress-ring";
import { ProgressBar } from "@/components/dashboard/progress-bar";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { CourseRow } from "@/components/dashboard/course-row";
import { CodePreview } from "@/components/dashboard/code-preview";
import { LessonCard, courseLessonCard, lessonCardFromScrim } from "@/components/dashboard/lesson-card";
import { Rail } from "@/components/dashboard/rail";
import { useNow } from "@/components/learning/use-now";
import { TechMark } from "@/components/codescrim/tech-mark";
import { timeAgo } from "@/lib/learn/time-ago";
import styles from "@/components/dashboard/dashboard.module.css";

type CourseTab = "progress" | "saved" | "completed";
type RailFilter = "all" | "lessons" | "courses" | "free" | "beginner";
type PathState = "done" | "current" | "locked";

interface LearningPathStep {
  topic: string;
  href: string;
  title: string;
  state: PathState;
}

const DASHBOARD_SAVED_COURSE_IDS_MOCK: readonly string[] = [];
const DASHBOARD_LEARNING_PATH_MOCK: readonly LearningPathStep[] = [
  { topic: "html", href: "/courses", title: "HTML", state: "current" },
  { topic: "css", href: "/courses", title: "CSS", state: "locked" },
  { topic: "javascript", href: "/courses", title: "JavaScript", state: "locked" },
  { topic: "react", href: "/courses", title: "React", state: "locked" },
];
const TAB_NAMES: Record<CourseTab, string> = { progress: "In progress", saved: "Saved", completed: "Completed" };
const FILTERS: readonly RailFilter[] = ["all", "lessons", "courses", "free", "beginner"];
const FILTER_NAMES: Record<RailFilter, string> = { all: "All", lessons: "Lessons", courses: "Courses", free: "Free", beginner: "Beginner" };

function formatDuration(seconds: number) {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

function dayGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function courseEntries(entries: Entry[], plans: Record<string, Plan>) {
  return entries.filter((entry): entry is Extract<Entry, { kind: "course" }> => entry.kind === "course" && Boolean(plans[entry.card.id]));
}

function selectDefaultTab(progress: Entry[], saved: Entry[], completed: Entry[]): CourseTab {
  if (progress.length) return "progress";
  if (saved.length) return "saved";
  if (completed.length) return "completed";
  return "progress";
}

function AccountProgress({ days, goalMinutes, minutesToday }: { days: number; goalMinutes: number; minutesToday: number }) {
  const dailyValue = Math.round((minutesToday / Math.max(1, goalMinutes)) * 100);
  return (
    <section className={styles.headerMetrics} aria-label="Your daily progress">
      <details className={styles.metricPopover}>
        <summary className={styles.streakChip} aria-label={`${days}-day streak. View streak details`}>
          <Icon name="flame" size={18} /><span>{days}-day streak</span><Icon name="chevron" size={14} />
        </summary>
        <span className={styles.popoverContent}><strong>{days} day streak</strong><span>Keep your learning habit going this week.</span></span>
      </details>
      <details className={styles.metricPopover}>
        <summary className={styles.goalChip}>
          <ProgressRing value={dailyValue} label="Daily goal progress"><b>{minutesToday}</b></ProgressRing>
          <span><strong>Daily goal</strong><small>{minutesToday} of {goalMinutes} min</small></span>
        </summary>
        <span className={styles.popoverContent}><strong>Today’s goal</strong><span>{minutesToday} of {goalMinutes} minutes complete.</span><ProgressBar value={dailyValue} label="Minutes toward today's goal" /></span>
      </details>
    </section>
  );
}

function ContinuePanel({
  cards,
  plans,
  journey,
  scrims,
}: {
  cards: CourseCard[];
  plans: Record<string, Plan>;
  journey: Journey;
  scrims: ScrimCard[];
}) {
  const mock = useDashboardMockData();
  const entries = useMemo(() => entriesOf(cards, plans, scrims, journey), [cards, plans, scrims, journey]);
  const resume = pickResume(entries, journey);
  if (!resume) return null;
  const plan = plans[resume.card.id];
  const lessons = plan?.modules.flatMap((module) => module.lessons) ?? [];
  const lesson = lessons.find((item) => item.id === resume.lesson.id);
  const position = Math.max(0, lessons.findIndex((item) => item.id === resume.lesson.id)) + 1;
  const completed = courseProgress(plan, journey).done;
  const code = scrims.find((item) => item.id === resume.lesson.id)?.code ?? mock.heroStarterCode;
  const duration = lesson ? formatDuration(lesson.durationSec) : "5 min";
  const href = resume.playable ? `/lesson/${resume.lesson.id}` : `/course/${resume.card.id}`;
  const isContinuing = resume.kind === "resume";

  return (
    <article className={styles.continuePanel} aria-labelledby="continue-title">
      <section className={styles.continueCopy}>
        <span className={styles.continueIdentity}><TechMark topic={resume.card.topic} size={44} neutral /><span className={styles.continueEyebrow}>{isContinuing ? `Continue · ${resume.card.title}` : "Start your first lesson"}</span></span>
        <h2 id="continue-title">{resume.lesson.title}</h2>
        <p>{`Lesson ${position} of ${lessons.length} · ~${duration} ${isContinuing ? "left" : "to start"}`}</p>
        <ProgressBar value={resume.percent} label={`${resume.card.title} progress`} showValue />
        <footer className={styles.continueActions}>
          <Button className={styles.primaryButton} label={isContinuing ? "Resume" : "Start"} variant="primary" size="lg" href={href} as={Link} icon={<Icon name="play" size={16} />} />
          <Link className={styles.secondaryLink} href={`/course/${resume.card.id}`}>View course</Link>
          {isContinuing && <span className={styles.completedHint}>{completed} lessons complete</span>}
        </footer>
      </section>
      <CodePreview lines={code} filename={scrims.find((item) => item.id === resume.lesson.id)?.file ?? "index.js"} />
    </article>
  );
}

function TodayPanel() {
  const mock = useDashboardMockData();
  const weekNames = ["M", "T", "W", "T", "F", "S", "S"];
  return (
    <aside className={styles.todayPanel} aria-labelledby="challenge-title">
      <header className={styles.sectionHeaderCompact}><span>Today</span><span className={styles.todayDate}>Your daily practice</span></header>
      <section className={styles.challengeContent}>
        <span className={styles.challengeIcon}><Icon name="code" size={18} /></span>
        <span className={styles.challengeMeta}>{mock.challenge.minutes} min <span>·</span> +{mock.challenge.xp} XP</span>
        <h2 id="challenge-title">{mock.challenge.title}</h2>
        <p>{mock.challenge.prompt}</p>
        <Button className={styles.secondaryButton} label="Start challenge" variant="secondary" href={mock.challenge.href} as={Link} />
      </section>
      <section className={styles.weekStrip} aria-label="Weekly learning activity">
        <header><span>This week</span><span>{mock.weeklyActivity.filter((day) => day === "done").length} day goal</span></header>
        <ol>
          {mock.weeklyActivity.map((status, index) => (
            <li className={styles[`day_${status}`]} key={`${weekNames[index]}-${index}`} aria-label={`${weekNames[index]}: ${status}`}>
              <span>{status === "done" ? "✓" : status === "today" ? "•" : ""}</span><small>{weekNames[index]}</small>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}

function CourseTabs({ entries, plans, journey }: { entries: Entry[]; plans: Record<string, Plan>; journey: Journey }) {
  const allCourses = courseEntries(entries, plans);
  const progress = allCourses.filter((entry) => entry.status === "started");
  const completed = allCourses.filter((entry) => entry.status === "completed");
  const saved = allCourses.filter((entry) => DASHBOARD_SAVED_COURSE_IDS_MOCK.includes(entry.card.id));
  const [tab, setTab] = useState<CourseTab>(() => selectDefaultTab(progress, saved, completed));
  const [userSelectedTab, setUserSelectedTab] = useState(false);
  const collections: Record<CourseTab, typeof allCourses> = { progress, saved, completed };
  const selected = collections[tab];

  useEffect(() => {
    if (!userSelectedTab && !collections[tab].length) setTab(selectDefaultTab(progress, saved, completed));
  }, [progress.length, saved.length, completed.length, userSelectedTab, tab]);

  const moveTab = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = (Object.keys(TAB_NAMES) as CourseTab[]).indexOf(tab);
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const next = (index + direction + 3) % 3;
    const nextTab = (Object.keys(TAB_NAMES) as CourseTab[])[next];
    setUserSelectedTab(true);
    setTab(nextTab);
    document.getElementById(`course-tab-${nextTab}`)?.focus();
  };

  return (
    <section className={styles.coursesPanel} aria-labelledby="courses-title">
      <header className={styles.sectionHeader}>
        <span><span className={styles.sectionKicker}>Your learning</span><h2 id="courses-title">Your courses</h2></span>
        <Link href="/courses" className={styles.quietLink}>Browse all</Link>
      </header>
      <nav className={styles.courseTabs} role="tablist" aria-label="Your courses">
        {(Object.keys(TAB_NAMES) as CourseTab[]).map((item) => (
          <button id={`course-tab-${item}`} key={item} type="button" role="tab" aria-selected={tab === item} aria-controls="course-tab-panel" tabIndex={tab === item ? 0 : -1} onClick={() => { setUserSelectedTab(true); setTab(item); }} onKeyDown={moveTab}>
            {TAB_NAMES[item]}<span>{collections[item].length}</span>
          </button>
        ))}
      </nav>
      <section id="course-tab-panel" role="tabpanel" aria-labelledby={`course-tab-${tab}`} className={styles.coursePanelContent}>
        {selected.length ? selected.map((entry) => (
          <CourseRow key={entry.key} course={entry.card} plan={entry.plan} journey={journey} lastActive={entry.recency >= 0 ? "Recently active" : "Not started"} />
        )) : (
          <EmptyState title="Your next course starts here" description="Pick a course and your progress will be saved here." actionLabel="Browse courses" href="/courses" />
        )}
      </section>
    </section>
  );
}

function LearningPath() {
  return (
    <aside className={styles.pathPanel} aria-labelledby="path-title">
      <header className={styles.sectionHeader}>
        <span><span className={styles.sectionKicker}>Recommended route</span><h2 id="path-title">Learning path</h2></span>
      </header>
      <ol className={styles.pathSteps}>
        {DASHBOARD_LEARNING_PATH_MOCK.map((step, index) => (
          <li className={`${styles.pathStep} ${styles[`path_${step.state}`]}`} key={step.topic}>
            <span className={styles.pathDot} aria-hidden="true">{step.state === "done" ? "✓" : index + 1}</span>
            <span><Link href={step.href}>{step.title}</Link><small>{step.state === "current" ? "Up next" : step.state === "done" ? "Complete" : "Locked"}</small></span>
          </li>
        ))}
      </ol>
      <Link className={styles.quietLink} href="/roadmap">View roadmap <Icon name="chevron" size={14} /></Link>
    </aside>
  );
}

function RecommendationRail({ cards, scrims, plans }: { cards: CourseCard[]; scrims: ScrimCard[]; plans: Record<string, Plan> }) {
  const now = useNow();
  const [filter, setFilter] = useState<RailFilter>("all");
  const lessonCards = scrims.map((scrim) => {
    const lesson = Object.values(plans).flatMap((plan) => plan.modules.flatMap((module) => module.lessons)).find((item) => item.id === scrim.id);
    return { ...lessonCardFromScrim(scrim), duration: lesson ? formatDuration(lesson.durationSec) : "5 min", level: lesson?.level ?? "Beginner", updatedAt: timeAgo(scrim.updatedAt, now ?? Date.parse(scrim.updatedAt)) };
  });
  const courseCards = cards.map((card) => ({ ...courseLessonCard(card), updatedAt: timeAgo(card.addedAt, now ?? Date.parse(card.addedAt)) }));
  const items = [
    ...lessonCards.map((item) => ({ ...item, kind: "lesson" as const })),
    ...courseCards.map((item) => ({ ...item, kind: "course" as const })),
  ].filter((item) => {
    if (filter === "lessons") return item.kind === "lesson";
    if (filter === "courses") return item.kind === "course";
    if (filter === "free") return item.isFree;
    if (filter === "beginner") return item.level.toLowerCase() === "beginner";
    return true;
  });

  return (
    <section className={styles.recommendations} aria-labelledby="recommendations-title">
      <header className={styles.sectionHeader}>
        <span><span className={styles.sectionKicker}>Keep exploring</span><h2 id="recommendations-title">Recommended for you</h2></span>
        <nav className={styles.filterChips} aria-label="Filter recommendations">
          {FILTERS.map((item) => <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{FILTER_NAMES[item]}</button>)}
        </nav>
      </header>
      <Rail label="Recommended lessons and courses">
        {items.map((item) => <LessonCard key={`${item.kind}-${item.href}`} {...item} />)}
      </Rail>
    </section>
  );
}

export interface DashboardViewProps {
  cards: CourseCard[];
  plans: Record<string, Plan>;
  scrims: ScrimCard[];
}

export function DashboardView({ cards, plans, scrims }: DashboardViewProps) {
  const journey = useJourney();
  const profile = useProfile();
  const mock = useDashboardMockData();
  const [ready, setReady] = useState(false);
  const [greeting, setGreeting] = useState("Good evening");
  const firstName: string | null = null;
  useEffect(() => {
    setReady(true);
    setGreeting(dayGreeting());
  }, []);
  const entries = useMemo(() => entriesOf(cards, plans, scrims, journey), [cards, plans, scrims, journey]);
  const completedLessons = Object.values(journey.lessons).filter((state) => state === "done").length;
  const inProgress = courseEntries(entries, plans).filter((entry) => entry.status === "started").length;

  return (
    <section className={styles.dashboard} aria-label="Dashboard">
      <header className={styles.dashboardHeader}>
        <span className={styles.welcome}>
          <h1>{firstName ? `${greeting}, ${firstName}` : "Welcome, Guest"}</h1>
          <p>{completedLessons ? `You’ve completed ${completedLessons} lessons. Your next one is ready.` : "Start with a small lesson and build from there."}</p>
        </span>
        <AccountProgress days={profile.streak} goalMinutes={mock.dailyGoalMinutes} minutesToday={mock.minutesToday} />
      </header>

      <section className={styles.primaryGrid} aria-label="Your next step">
        <ContinuePanel cards={cards} plans={plans} journey={journey} scrims={scrims} />
        <TodayPanel />
      </section>

      <section className={styles.statsGrid} aria-label="Your learning statistics">
        <StatCard label="Lessons completed" value={completedLessons} detail="Since you started" trend={mock.lessonsTrend} isLoading={!ready} />
        <StatCard label="Minutes this week" value={mock.weeklyMinutes} detail="Across your lessons" trend={mock.weeklyMinutesTrend} isLoading={!ready} />
        <StatCard label="Streak / best" value={`${profile.streak} / ${mock.bestStreak}`} detail="Days in a row" isLoading={!ready} />
        <StatCard label="Courses in progress" value={inProgress} detail="Keep the momentum" isLoading={!ready} />
      </section>

      <section className={styles.secondaryGrid} aria-label="Your courses and learning path">
        <CourseTabs entries={entries} plans={plans} journey={journey} />
        <LearningPath />
      </section>

      <RecommendationRail cards={cards} scrims={scrims} plans={plans} />

      <footer className={styles.dashboardFooter}>
        <span>Build your skills one small step at a time.</span>
        <span><Link href="/support#community">Community</Link><Link href="/docs">Docs</Link></span>
      </footer>
    </section>
  );
}
