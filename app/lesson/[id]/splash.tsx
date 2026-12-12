"use client";

import type { LessonContext } from "@/lib/curriculum/plan";
import type { Journey } from "@/lib/player/journey";
import { formatTime } from "./player-bar";

interface Props {
  course: string;
  title: string;
  index?: number;
  total?: number;
  durationMs: number;
  lessonId: string;
  moduleLessons?: LessonContext["moduleLessons"];
  journey: Journey;
  onStart: () => void;
  onSkip: () => void;
}

/** What the learner sees before the first play: where they are, how long it takes, and one big button. */
export function Splash({ course, title, index, total, durationMs, lessonId, moduleLessons, journey, onStart, onSkip }: Props) {
  const done = moduleLessons?.filter((l) => journey.lessons[l.id] === "done").length ?? 0;
  return (
    <div className="pl-splash" role="region" aria-label="Lesson start">
      <div className="pl-splash-card">
        <p className="pl-splash-course">{course}</p>
        <h1>{title}</h1>
        <p className="pl-splash-meta">
          {index && total ? <span>Lesson {index} of {total}</span> : null}
          <span>{formatTime(durationMs)} long</span>
        </p>
        {moduleLessons && moduleLessons.length > 0 && (
          <div className="pl-strip-wrap">
            <ol className="pl-strip" aria-label="Lessons in this module">
              {moduleLessons.map((l) => (
                <li key={l.id} data-state={l.id === lessonId ? "current" : journey.lessons[l.id] === "done" ? "done" : "todo"} title={l.title}>
                  <span className="sr-only">{l.title}{l.id === lessonId ? " (this lesson)" : journey.lessons[l.id] === "done" ? " (done)" : ""}</span>
                </li>
              ))}
            </ol>
            <p>{done} of {moduleLessons.length} lessons in this module done</p>
          </div>
        )}
        <button className="pl-splash-play" onClick={onStart} aria-label="Start lesson">
          <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
        </button>
        <p className="pl-splash-hint">Press Space, or pause any time to edit the code yourself.</p>
        <button className="pl-splash-skip" onClick={onSkip}>Explore the code first</button>
      </div>
    </div>
  );
}
