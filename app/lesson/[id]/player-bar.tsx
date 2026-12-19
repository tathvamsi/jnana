"use client";

import { useState } from "react";
import { SKIP_MS } from "@/lib/player/keys";

export const RATES = [0.75, 1, 1.25, 1.5, 2];

export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A distinct challenge marker; completed challenges switch to the success token. */
function ChallengeMark({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M12 2.8 21 12l-9 9.2L3 12Z" className={lit ? "pl-challenge-mark lit" : "pl-challenge-mark"} />
      {lit && <path d="m8.5 12 2.2 2.2 4.8-4.8" className="pl-challenge-check" />}
    </svg>
  );
}

interface Props {
  playing: boolean;
  timeMs: number;
  durationMs: number;
  rate: number;
  challenges: { atMs: number; done: boolean }[];
  /** Where the teacher runs the code. Ticks on the track mark the end of each section. */
  sections: number[];
  muted: boolean;
  onMute: () => void;
  captions: boolean;
  reduceMotion: boolean;
  onToggle: () => void;
  onSeek: (ms: number) => void;
  onRate: (rate: number) => void;
  onCaptions: () => void;
  onReduceMotion: (value: boolean) => void;
  onShortcuts: () => void;
}

export function PlayerBar(props: Props) {
  const { playing, timeMs, durationMs, challenges } = props;
  const [menu, setMenu] = useState(false);
  const progress = durationMs ? (timeMs / durationMs) * 100 : 0;

  return (
    <footer className="pl-bar">
      <div className="pl-bar-row">
        <button className="pl-play" aria-label={playing ? "Pause" : "Play"} title="Play or pause (Space)" onClick={props.onToggle}>
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
          </svg>
        </button>
        <button className="pl-skip" aria-label="Back 10 seconds" title="Back 10 seconds (Left arrow)" onClick={() => props.onSeek(timeMs - SKIP_MS)}>
          ↺ 10
        </button>
        <button className="pl-skip" aria-label="Forward 10 seconds" title="Forward 10 seconds (Right arrow)" onClick={() => props.onSeek(timeMs + SKIP_MS)}>
          10 ↻
        </button>

        <div className="pl-scrub" style={{ "--p": `${progress}%` } as React.CSSProperties}>
          <input
            type="range"
            aria-label="Seek"
            aria-valuetext={`${formatTime(timeMs)} of ${formatTime(durationMs)}`}
            min={0}
            max={durationMs}
            value={Math.round(timeMs)}
            onChange={(e) => props.onSeek(Number(e.target.value))}
          />
          {props.sections.map((atMs, i) => (
            <span key={atMs} className="pl-tick" aria-hidden="true" title={`Section ${i + 1} ends`} style={{ left: `${(atMs / durationMs) * 100}%` }} />
          ))}
          {challenges.map((c, i) => (
            <button
              key={c.atMs}
              className="pl-marker"
              data-done={c.done}
              aria-label={`Go to challenge ${i + 1}`}
              title={`Challenge ${i + 1}${c.done ? " (completed)" : ""}`}
              style={{ left: `${(c.atMs / durationMs) * 100}%` }}
              onClick={() => props.onSeek(c.atMs)}
            >
              <ChallengeMark lit={c.done} />
            </button>
          ))}
        </div>

        <span className="pl-time">
          {formatTime(timeMs)} / {formatTime(durationMs)}
        </span>
        <button className="pl-chip" aria-pressed={props.muted} aria-label={props.muted ? "Unmute" : "Mute"} title={props.muted ? "Unmute" : "Mute"} onClick={props.onMute}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
            {props.muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
          </svg>
        </button>
        <select aria-label="Speed" className="pl-rate" value={props.rate} onChange={(e) => props.onRate(Number(e.target.value))}>
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r}x
            </option>
          ))}
        </select>
        <button className="pl-chip" aria-pressed={props.captions} aria-label="Captions" title="Captions" onClick={props.onCaptions}>
          CC
        </button>
        <div className="pl-menu">
          <button className="pl-chip" aria-label="Settings" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="8" cy="17" r="2" />
            </svg>
          </button>
          {menu && (
            <div className="pl-popover" role="menu">
              <button
                role="menuitem"
                onClick={() => {
                  setMenu(false);
                  props.onShortcuts();
                }}
              >
                Keyboard shortcuts <kbd>?</kbd>
              </button>
              <label role="menuitemcheckbox" aria-checked={props.reduceMotion}>
                <input type="checkbox" checked={props.reduceMotion} onChange={(e) => props.onReduceMotion(e.target.checked)} />
                Reduce motion
              </label>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
