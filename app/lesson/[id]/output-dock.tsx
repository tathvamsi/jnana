"use client";

import { useEffect, useRef, useState } from "react";
import { injectPreviewStorage, readConsoleMessage, readPreviewStorageMessage, sanitizePreviewStorage, type ConsoleLine, type PreviewStorage } from "@/lib/player/preview";
import { ResizeHandle } from "./resize-handle";

type Tab = "preview" | "console";

interface Props {
  lessonId: string;
  /** The page to run, or null if nothing has run yet. */
  document: string | null;
  /** A new key means the code ran again: the console is emptied and shown. */
  runKey: string;
  /** False for a lesson with no HTML file: there is no page to look at, only the console. */
  hasPreview: boolean;
  runnable: boolean;
  playing: boolean;
  onRun: () => void;
  /** The teacher opening or closing the preview, when the lesson does that on cue. */
  cue: { id: number; open: boolean } | null;
}

const MIN = 96;
const MAX = 560;
const STORAGE_PREFIX = "jnana:lesson-preview:";

interface PreviewStorageState {
  lessonId: string;
  ready: boolean;
  saved: PreviewStorage;
  runKey: string;
  run: PreviewStorage;
}

/**
 * The output dock under the editor. It is a thin bar until the code first runs, then opens on
 * the Console and flashes each new line. A resizable, collapsible panel; Preview is a tab only
 * when the lesson has a page.
 */
export function OutputDock({ lessonId, document: page, runKey, hasPreview, runnable, playing, onRun, cue }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("console");
  const [height, setHeight] = useState<number | null>(null);
  const [previewStorage, setPreviewStorage] = useState<PreviewStorageState>({ lessonId: "", ready: false, saved: {}, runKey: "", run: {} });
  const storageKey = `${STORAGE_PREFIX}${lessonId}`;
  const storageReady = previewStorage.lessonId === lessonId && previewStorage.ready;
  const [seenRun, setSeenRun] = useState(runKey);
  const [seenCue, setSeenCue] = useState(cue?.id ?? null);

  // Running again starts an empty console, and brings the Console to the front.
  if (seenRun !== runKey) {
    setSeenRun(runKey);
    setLines([]);
    if (page) {
      setOpen(true);
      setTab("console");
    }
  }
  if (seenCue !== (cue?.id ?? null)) {
    setSeenCue(cue?.id ?? null);
    if (cue) {
      setOpen(cue.open);
      if (cue.open && hasPreview) setTab("preview");
    }
  }
  // Freeze the data passed into this run. Writes from the iframe update the
  // saved snapshot without changing srcDoc and restarting the learner's code.
  if (storageReady && previewStorage.runKey !== runKey) {
    setPreviewStorage((current) => current.lessonId === lessonId
      ? { ...current, runKey, run: current.saved }
      : current);
  }
  const shown: Tab = hasPreview ? tab : "console";

  useEffect(() => {
    let cancelled = false;
    // Defer the browser-only read so it cannot affect server/client hydration.
    queueMicrotask(() => {
      let saved: PreviewStorage = {};
      try {
        saved = sanitizePreviewStorage(JSON.parse(window.localStorage.getItem(storageKey) ?? "{}"));
      } catch {}
      if (!cancelled) setPreviewStorage({ lessonId, ready: true, saved, runKey: "", run: {} });
    });
    return () => { cancelled = true; };
  }, [lessonId, storageKey]);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      const storage = readPreviewStorageMessage(event, frame.current?.contentWindow);
      if (storage) {
        setPreviewStorage((current) => current.lessonId === lessonId ? { ...current, saved: storage } : current);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(storage));
        } catch {}
      }
      const line = readConsoleMessage(event, frame.current?.contentWindow);
      if (line) setLines((all) => [...all.slice(-199), line]);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [lessonId, storageKey, runKey]);

  // A line is flashed by its own animation when it first appears; the newest is kept in view.
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [lines.length]);

  const pick = (next: Tab) => {
    setTab(next);
    setOpen(true);
  };
  const tabs: { id: Tab; name: string }[] = hasPreview
    ? [{ id: "preview", name: "Preview" }, { id: "console", name: "Console" }]
    : [{ id: "console", name: "Console" }];

  return (
    <>
      {open && (
        <ResizeHandle
          orientation="horizontal"
          label="Resize output"
          value={height ?? 240}
          min={MIN}
          max={MAX}
          direction={-1}
          onChange={setHeight}
        />
      )}
      <section
        className="pl-dock"
        data-open={open}
        data-ui="dock"
        style={height === null ? undefined : ({ "--dock": `${height}px` } as React.CSSProperties)}
        aria-label="Output"
      >
        <header>
          <div className="pl-dock-tabs" role="tablist" aria-label="Output">
            {tabs.map(({ id, name }) => (
              <button
                key={id}
                role="tab"
                data-ui={id}
                aria-selected={open && shown === id}
                onClick={() => pick(id)}
              >
                {name}
                {id === "console" && lines.length > 0 && <span className="pl-count">{lines.length}</span>}
              </button>
            ))}
          </div>
          {!open && <span className="pl-dock-hint">{runnable ? "Output appears here when the code runs" : "Narrated code walkthrough · code does not run here"}</span>}
          <span className="pl-dock-space" />
          {runnable && <button className="pl-run" data-ui="run" disabled={playing} title="Run (Ctrl+Enter)" onClick={onRun}>Run</button>}
          <button
            className="pl-fold"
            aria-expanded={open}
            aria-label={open ? "Collapse output" : "Expand output"}
            onClick={() => setOpen(!open)}
          >
            <span aria-hidden="true">▾</span>
          </button>
        </header>
        <div className="pl-dock-body" hidden={!open}>
          {runnable && hasPreview && (
            <div className="pl-dock-pane" hidden={shown !== "preview"} aria-label="Live preview">
              {page && storageReady ? (
                <iframe key={runKey} ref={frame} title="Preview" srcDoc={injectPreviewStorage(page, previewStorage.run)} sandbox="allow-scripts" />
              ) : <p className="pl-empty">{page ? "Preparing lesson storage…" : "Nothing has run yet."}</p>}
            </div>
          )}
          <div className="pl-dock-pane" hidden={shown !== "console"}>
            {!runnable ? <p className="pl-empty">This is a narrated source-code walkthrough. Follow the edits and try the task in your own compiler.</p> : <>
            {/* The page runs here even when there is nothing to see, so that its console reaches the dock. */}
            {!hasPreview && page && storageReady && (
              <iframe key={runKey} ref={frame} title="Code runner" srcDoc={injectPreviewStorage(page, previewStorage.run)} sandbox="allow-scripts" className="pl-runner" tabIndex={-1} aria-hidden="true" />
            )}
            {page ? (
              <ul aria-label="Console">
                {lines.length === 0 ? (
                  <li className="pl-muted">Output from console.log appears here.</li>
                ) : (
                  lines.map((line, i) => (
                    <li
                      key={i}
                      data-kind={line.kind}
                      ref={i === lines.length - 1 ? end : undefined}
                    >
                      {line.text}
                    </li>
                  ))
                )}
              </ul>
            ) : (
              <p className="pl-empty">Run the code to see what it prints.</p>
            )}
            </>}
          </div>
        </div>
      </section>
    </>
  );
}
