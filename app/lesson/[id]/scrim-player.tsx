"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { CodeScrimLogo } from "@/components/brand/codescrim-logo";
import { Badge } from "@astryxdesign/core/Badge";
import { useToast } from "@astryxdesign/core/Toast";
import { XPBadge } from "@/components/codescrim/xp-badge";
import { ThemeButton } from "@/components/theme-switcher";
import type { LessonContext } from "@/lib/curriculum/plan";
import type { Files } from "@/lib/lesson/edits";
import type { LessonFile } from "@/lib/lesson/script";
import { stateAt } from "@/lib/lesson/state";
import type { AudioClip, Timeline } from "@/lib/lesson/timeline";
import { allPassed, runTests, type CheckReport } from "@/lib/player/checker";
import { PlaybackClock } from "@/lib/player/clock";
import { getAIFeedback } from "@/lib/player/feedback";
import { hintFor } from "@/lib/player/hint";
import { focusKind, isHelpKey, isSaveKey, shortcut, SKIP_MS } from "@/lib/player/keys";
import { createCopyStore } from "@/lib/player/learner-copy";
import { captionAt } from "@/lib/player/caption";
import { clickingAt, highlightAt, pointerAt } from "@/lib/player/staging";
import { buildPreview, hasPreview } from "@/lib/player/preview";
import type { EditorView } from "@codemirror/view";
import { dayOf, emptyProfile } from "@/lib/player/profile";
import { journeyStore, useJourney } from "@/components/learning/use-journey";
import { profileStore as profiles } from "@/components/learning/use-profile";
import { createProgressStore } from "@/lib/player/progress";
import { createStore } from "@/lib/player/store";
import { ChallengePanel, Sparks } from "./challenge-panel";
import { CaptionBoundary } from "./caption-boundary";
import { CodeEditor } from "./code-editor";
import { EndScreen } from "./end-screen";
import { OutputDock } from "./output-dock";
import { TeacherPointer } from "./teacher-pointer";
import { formatTime, PlayerBar } from "./player-bar";
import { ShortcutSheet } from "./shortcut-sheet";
import { Splash } from "./splash";
import "./player.css";

const copies = createCopyStore(() => window.localStorage);
const progress = createProgressStore(() => window.localStorage);
const motion = createStore(
  () => window.localStorage,
  () => "codescrim:reduce-motion",
  (value): value is boolean => typeof value === "boolean",
);

const DEFAULT_XP = 20;
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface Props {
  title: string;
  starterFiles: LessonFile[];
  timeline: Timeline;
  /** Where the lesson sits in the curriculum, if it is listed there. */
  context?: LessonContext | null;
}

export function ScrimPlayer({ title, starterFiles, timeline, context = null }: Props) {
  const { lessonId, durationMs, events } = timeline;
  const runnable = timeline.language === undefined || ["javascript", "html", "css"].includes(timeline.language);
  const challenges = useMemo(() => events.filter((e) => e.type === "challenge-start"), [events]);
  const [clock] = useState(
    () => new PlaybackClock(durationMs, timeline.audio, challenges.map((c) => c.atMs)),
  );
  const { timeMs, playing, rate } = useSyncExternalStore(
    clock.subscribe,
    clock.getSnapshot,
    clock.getSnapshot,
  );
  const copy = useSyncExternalStore(
    copies.subscribe,
    () => copies.load(lessonId),
    () => null,
  );
  const done = useSyncExternalStore(
    progress.subscribe,
    () => progress.load(lessonId),
    () => null,
  );
  const profile = useSyncExternalStore(profiles.subscribe, profiles.load, () => emptyProfile);
  const reduceMotion =
    useSyncExternalStore(motion.subscribe, () => motion.load("x"), () => null) ?? false;

  // The last check of a challenge. Cleared when the code changes or playback moves.
  const [check, setCheck] = useState<{
    atMs: number;
    report?: CheckReport;
    feedback?: string | null;
  } | null>(null);
  // Lets a check that is still running tell that it is out of date.
  const attempt = useRef(0);
  const clearCheck = () => {
    attempt.current++;
    setCheck(null);
  };

  // What the learner is looking at while paused. Reset when playback moves.
  const [viewFile, setViewFile] = useState<string | null>(null);
  const [peekTeacher, setPeekTeacher] = useState(false);
  const [myRun, setMyRun] = useState<{ id: number; document: string } | null>(null);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const followTeacher = () => {
    setEndClosed(false);
    clearCheck();
    setViewFile(null);
    setPeekTeacher(false);
    setMyRun(null);
    setHintAt(null);
  };

  const journey = useJourney();
  const [splashGone, setSplashGone] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [saved, setSaved] = useState(0);
  const showToast = useToast();
  const [celebration, setCelebration] = useState({ burst: 0, xp: 0 });
  const [endClosed, setEndClosed] = useState(false);

  useEffect(() => profiles.visit(dayOf(new Date())), []);

  // The first play counts as starting the lesson.
  if (playing && !splashGone) setSplashGone(true);
  useEffect(() => {
    if (playing) journeyStore.started(lessonId);
  }, [playing, lessonId]);

  // A lesson is complete once the learner has watched it to the end. XP comes only from passing a challenge.
  const finished = timeMs >= durationMs && journey.lessons[lessonId] !== undefined;
  useEffect(() => {
    if (finished) journeyStore.done(lessonId, dayOf(new Date()));
  }, [finished, lessonId]);

  const teacher = stateAt(timeline, starterFiles, timeMs);
  const showMine = !playing && copy !== null && !peekTeacher;
  const editable = !playing && (copy === null || showMine);
  // Only files the lesson has: a saved copy may be from an older version.
  const myFiles: Files =
    copy === null
      ? teacher.files
      : new Map([...teacher.files].map(([path, content]) => [path, copy[path] ?? content]));
  const files = showMine ? myFiles : teacher.files;
  const activeFile = (!playing && viewFile) || teacher.activeFile;
  const source = playing ? "playing" : editable ? "editable" : "teacher";

  const lastRunMs = events.findLast((e) => e.type === "run" && e.atMs <= timeMs)?.atMs;
  const teacherRun = useMemo(
    () =>
      lastRunMs === undefined
        ? null
        : buildPreview(stateAt(timeline, starterFiles, lastRunMs).files),
    [timeline, starterFiles, lastRunMs],
  );

  const challengeIndex = playing ? -1 : challenges.findIndex((c) => c.atMs === timeMs);
  const challenge = challenges[challengeIndex]?.challenge;
  const clip = timeline.audio.findLast((c) => c.startMs <= timeMs);
  const pointer = pointerAt(timeline, timeMs);
  const highlight = source === "editable" ? null : highlightAt(timeline, activeFile, timeMs);
  const editorView = useRef<EditorView | null>(null);
  const cueEvent = events.findLast((e) => e.type === "preview" && e.atMs <= timeMs);
  const cue = cueEvent?.type === "preview" ? { id: cueEvent.atMs, open: cueEvent.open } : null;

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function loop(now) {
      clock.tick(now);
      frame = requestAnimationFrame(loop);
    });
    // Animation frames stop in a hidden tab. This keeps the narration going.
    const timer = setInterval(() => clock.tick(performance.now()), 250);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, [clock, playing]);

  useEffect(() => () => clock.pause(), [clock]);

  // Downloads the narration up front, so that no clip waits for the network
  // when its turn comes. A clip that is not here yet plays from its file.
  useEffect(() => {
    const controller = new AbortController();
    const urls = new Map<string, string>();
    for (const { src } of timeline.audio) {
      if (!src) continue;
      fetch(`/${src}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const blob = await response.blob();
          if (controller.signal.aborted) return;
          const url = URL.createObjectURL(blob);
          urls.set(src, url);
          clock.useDownload(src, url);
        })
        .catch(() => {});
    }
    return () => {
      controller.abort();
      for (const [src, url] of urls) {
        clock.useDownload(src, null);
        URL.revokeObjectURL(url);
      }
    };
  }, [clock, timeline]);

  const audioRef = useCallback((el: HTMLAudioElement | null) => clock.attachAudio(el), [clock]);

  const run = () =>
    setMyRun((last) => ({ id: (last?.id ?? 0) + 1, document: buildPreview(files) }));

  const submit = async () => {
    if (!challenge) return;
    const id = ++attempt.current;
    const atMs = timeMs;
    setCheck({ atMs });
    // The learner sees their own output in the console while the tests run.
    run();
    const report = await runTests(myFiles, challenge.tests);
    if (id !== attempt.current) return;
    setCheck({ atMs, report });
    if (allPassed(report)) {
      if (!done?.includes(challengeIndex)) progress.save(lessonId, [...(done ?? []), challengeIndex]);
      // XP is paid once for each challenge, however many times it is passed.
      const key = `${lessonId}:${challengeIndex}`;
      const xp = profiles.load().awarded.includes(key) ? 0 : context?.xp || DEFAULT_XP;
      profiles.award(key, xp);
      setCelebration((c) => ({ burst: c.burst + 1, xp }));
      if (xp > 0) showToast({ body: `+${xp} XP`, uniqueID: `xp-${key}` });
    }
    const feedback = await getAIFeedback(Object.fromEntries(myFiles), challenge).catch(() => null);
    if (id === attempt.current) setCheck({ atMs, report, feedback });
  };

  const togglePlay = () => {
    if (playing) return clock.pause();
    followTeacher();
    clock.play(performance.now());
  };

  const seek = (ms: number) => {
    followTeacher();
    clock.seek(ms);
  };

  const save = () => {
    if (editable) copies.save(lessonId, Object.fromEntries(files));
    setSaved((n) => n + 1);
  };

  // Captured before the editor sees the key, which would otherwise insert a
  // blank line for Ctrl+Enter, or move its cursor for the arrows.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (sheet) return;
    const take = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    const focus = focusKind(document.activeElement);
    // Ctrl+Enter (Cmd+Enter on a Mac) runs the code.
    if (event.key === "Enter" && ctrlOrMeta) {
      if (playing) return;
      take();
      if (runnable) return run();
      return;
    }
    if (isSaveKey({ key: event.key, ctrlOrMeta, alt: event.altKey, shift: event.shiftKey })) {
      take();
      return save();
    }
    if (isHelpKey({ key: event.key, ctrlOrMeta, alt: event.altKey, focus })) {
      take();
      return setSheet(true);
    }
    const action = shortcut({
      key: event.key,
      modified: ctrlOrMeta || event.altKey || event.shiftKey,
      repeat: event.repeat,
      focus,
    });
    if (!action) return;
    take();
    // So that the next space does not type into the editor once it unlocks.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (action === "toggle") return togglePlay();
    seek(clock.getSnapshot().timeMs + (action === "back" ? -SKIP_MS : SKIP_MS));
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener, true);
    return () => window.removeEventListener("keydown", listener, true);
  }, []);

  // A clicked button does not keep focus, so space still means play or pause.
  const keepFocus = (event: React.MouseEvent) => {
    if ((event.target as Element).closest("button")) event.preventDefault();
  };

  const here = check?.atMs === timeMs;
  const lessonList = context?.moduleLessons ?? [];
  const nextLesson = lessonList[lessonList.findIndex((l) => l.id === lessonId) + 1] ?? null;
  const status = playing ? "watching" : editable ? "control" : "teacher";
  const crumbs = context
    ? [context.course.title, capitalise(context.module.title.replace(/^(Project|Practice): /, ""))]
    : [];

  return (
    <div
      className="pl"
      data-challenge={Boolean(challenge)}
      data-playing={playing}
      data-motion={reduceMotion ? "reduced" : undefined}
      style={{ "--side": sidebarOpen ? "232px" : "52px" } as React.CSSProperties}
      onMouseDown={keepFocus}
    >
      <audio ref={audioRef} preload="auto" muted={muted} />

      <header className="pl-top">
        <Link className="pl-logo" href="/" aria-label="Back to CodeScrim home">
          <span className="pl-logo-full" aria-hidden="true"><CodeScrimLogo /></span>
          <span className="pl-logo-compact" aria-hidden="true"><CodeScrimLogo compact /></span>
        </Link>
        <nav className="pl-crumbs" aria-label="Breadcrumb">
          <ol>
            {crumbs.map((crumb) => (
              <li key={crumb} className="pl-crumb-far">{crumb}</li>
            ))}
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
        {context && (
          <span className="pl-lesson-count">
            Lesson {context.index} <span>of {context.total}</span>
          </span>
        )}
        {challenge ? (
          <div className="pl-exercise" role="group" aria-label="Challenge controls">
            <span className="pl-status" data-mode="challenge">
              <span className="pl-status-dot" aria-hidden="true" />
              Challenge {challengeIndex + 1}
            </span>
            <button className="pl-btn pl-btn-small" onClick={togglePlay} title="Skip and watch the narrator solve it">
              Skip
            </button>
            <button
              className="pl-btn pl-btn-small pl-btn-primary"
              disabled={here && check?.report === undefined}
              onClick={submit}
            >
              {here && check?.report === undefined ? "Checking…" : "Check my code"}
            </button>
          </div>
        ) : (
          <span className="pl-status" data-mode={status} role="status">
            <span className="pl-status-dot" aria-hidden="true" />
            {status === "watching" ? "Watching" : status === "control" ? "You're in control" : "Teacher's code"}
          </span>
        )}
        <span className="pl-clock" aria-label="Lesson time">{formatTime(timeMs)} / {formatTime(durationMs)}</span>
        <div className="pl-stats">
          <Badge variant="pink" label={`${profile.streak} day streak`} />
          <XPBadge amount={profile.xp} />
        </div>
        <ThemeButton />
      </header>

      <div className="pl-main">
        <aside className="pl-side" data-open={sidebarOpen} aria-label="Files">
          <div className="pl-side-head">
            <h2>Files</h2>
            <button
              className="pl-fold"
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Collapse file sidebar" : "Expand file sidebar"}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <span aria-hidden="true">{sidebarOpen ? "‹" : "›"}</span>
            </button>
          </div>
          <ul className="pl-files">
            {[...files.keys()].map((file) => (
              <li key={file}>
                <button
                  aria-pressed={file === activeFile}
                  disabled={playing}
                  title={file}
                  onClick={() => setViewFile(file)}
                >
                  <span aria-hidden="true" className="pl-file-icon">{file.endsWith(".css") ? "#" : file.endsWith(".html") ? "‹›" : "JS"}</span>
                  <span className="pl-file-name">{file}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="pl-versions">
            <label>
              <input
                type="checkbox"
                checked={showMine}
                disabled={playing || copy === null}
                onChange={(e) => {
                  setPeekTeacher(!e.target.checked);
                  setMyRun(null);
                }}
              />
              Show my version
            </label>
            <button
              className="pl-btn"
              disabled={playing || copy === null}
              onClick={() => {
                copies.clear(lessonId);
                followTeacher();
              }}
            >
              Reset to teacher&apos;s code
            </button>
          </div>
        </aside>

        <section className="pl-centre">
          <div className="pl-toolbar">
            <div className="pl-tabs" role="tablist" aria-label="Open files" data-ui="tabs">
              {[...files.keys()].map((file) => (
                <button key={file} role="tab" aria-selected={file === activeFile} disabled={playing} title={file} onClick={() => setViewFile(file)}>
                  {file}
                </button>
              ))}
            </div>
            {saved > 0 && !playing && (
              <span key={saved} className="pl-saved">Saved in this browser ✓</span>
            )}
            {showMine && (
              <button className="pl-btn pl-btn-small" onClick={() => setPeekTeacher(true)}>
                Back to teacher&apos;s code
              </button>
            )}
            {!playing && copy !== null && peekTeacher && (
              <button className="pl-btn pl-btn-small" onClick={() => setPeekTeacher(false)}>
                Back to my code
              </button>
            )}
            <div className="pl-toggles" role="group" aria-label="Panels">
              <button aria-pressed={sidebarOpen} title="Show or hide the file sidebar" onClick={() => setSidebarOpen(!sidebarOpen)}>Sidebar</button>
            </div>
          </div>
          <div className="pl-editor">
            <div className="pl-code">
              <CodeEditor
                stateKey={`${source}:${activeFile}`}
                file={activeFile}
                value={files.get(activeFile) ?? ""}
                readOnly={!editable}
                cursor={!showMine && activeFile === teacher.activeFile ? teacher.cursor : undefined}
                highlight={highlight}
                onView={(view) => (editorView.current = view)}
                onChange={(value) => {
                  clearCheck();
                  setViewFile(activeFile);
                  copies.save(lessonId, { ...Object.fromEntries(files), [activeFile]: value });
                }}
              />
            </div>
            {captions && !challenge && (
              <div className="pl-caption-strip">
                <CaptionBoundary>
                  <Caption clip={clip} elapsedMs={timeMs - (clip?.startMs ?? 0)} />
                </CaptionBoundary>
              </div>
            )}
          </div>
          <OutputDock
            lessonId={lessonId}
            document={myRun?.document ?? teacherRun}
            runKey={myRun ? `mine-${myRun.id}` : `teacher-${lastRunMs ?? "none"}`}
            hasPreview={hasPreview(files.keys())}
            runnable={runnable}
            playing={playing}
            onRun={run}
            cue={cue}
          />
          {challenge && (
            <ChallengePanel
              prompt={challenge.prompt}
              hint={hintFor(challenge)}
              hintShown={hintAt === timeMs}
              completed={done?.includes(challengeIndex) ?? false}
              report={here ? check.report : undefined}
              feedback={here ? check.feedback : undefined}
              usingSavedCopy={copy !== null}
              last={timeMs >= durationMs}
              xp={celebration.xp}
              onHint={() => setHintAt(hintAt === timeMs ? null : timeMs)}
              onContinue={togglePlay}
            />
          )}
        </section>

        {!splashGone && timeMs === 0 && !playing && (
          <Splash
            course={context?.course.title ?? "CodeScrim"}
            title={title}
            index={context?.index}
            total={context?.total}
            durationMs={durationMs}
            lessonId={lessonId}
            moduleLessons={context?.moduleLessons}
            journey={journey}
            onStart={togglePlay}
            onSkip={() => setSplashGone(true)}
          />
        )}
      </div>

      <PlayerBar
        playing={playing}
        timeMs={timeMs}
        durationMs={durationMs}
        rate={rate}
        challenges={challenges.map((c, i) => ({ atMs: c.atMs, done: done?.includes(i) ?? false }))}
        sections={events.filter((e) => e.type === "run").map((e) => e.atMs)}
        muted={muted}
        onMute={() => setMuted(!muted)}
        captions={captions}
        reduceMotion={reduceMotion}
        onToggle={togglePlay}
        onSeek={seek}
        onRate={(r) => clock.setRate(r)}
        onCaptions={() => setCaptions(!captions)}
        onReduceMotion={(value) => motion.save("x", value)}
        onShortcuts={() => setSheet(true)}
      />

      {timeMs >= durationMs && !playing && !challenge && !endClosed && splashGone && (
        <EndScreen
          recap={recapOf(timeline)}
          xp={(done?.length ?? 0) * (context?.xp || DEFAULT_XP)}
          challenges={challenges.length}
          passed={done?.length ?? 0}
          next={nextLesson}
          hasMine={copy !== null}
          onReplay={() => {
            seek(0);
            clock.play(performance.now());
          }}
          onCompare={() => {
            setPeekTeacher(false);
            setEndClosed(true);
          }}
          onClose={() => setEndClosed(true)}
        />
      )}
      <TeacherPointer
        pointer={pointer}
        clicking={pointer ? clickingAt(pointer, timeMs) : false}
        activeFile={activeFile}
        getView={() => editorView.current}
        visible={source !== "editable"}
      />
      <Sparks burst={celebration.burst} />
      <ShortcutSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}

/** The caption of the clip being spoken. Kept apart so that the boundary above it can catch a failure. */
function Caption({ clip, elapsedMs }: { clip: AudioClip | undefined; elapsedMs: number }) {
  const caption = clip ? captionAt(clip, elapsedMs) : null;
  if (!clip || !caption) return null;
  return (
    <p key={`${clip.id}-${caption.sentence}`} aria-label="Narration" className="pl-caption">
      {caption.words.map((w, i) => (
        <span key={i} data-state={w.state}>
          {w.text}{" "}
        </span>
      ))}
    </p>
  );
}

/** The last words of the lesson, as its recap: the closing narration, cut to two sentences. */
function recapOf(timeline: Timeline): string {
  const last = timeline.audio.at(-1)?.text ?? "";
  return (last.match(/[^.!?]+[.!?]+/g) ?? [last]).slice(0, 2).join(" ").trim();
}
