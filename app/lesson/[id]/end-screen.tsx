"use client";

import Link from "next/link";

interface Props {
  /** One or two sentences. */
  recap: string;
  xp: number;
  challenges: number;
  passed: number;
  next: { id: string; title: string } | null;
  hasMine: boolean;
  onReplay: () => void;
  onCompare: () => void;
  onClose: () => void;
}

/** Shown when the lesson has played to its end. */
export function EndScreen({ recap, xp, challenges, passed, next, hasMine, onReplay, onCompare, onClose }: Props) {
  return (
    <div className="pl-end" role="dialog" aria-modal="false" aria-label="Lesson complete">
      <div className="pl-end-card">
        <p className="pl-end-tag">Lesson complete ✓</p>
        <p className="pl-end-recap">{recap}</p>
        <p className="pl-end-xp">
          {xp > 0 ? `+${xp} XP earned` : challenges > 0 ? "No XP yet: pass the challenge to earn it" : "Watched to the end"}
          {challenges > 0 && <span> · {passed} of {challenges} challenge{challenges === 1 ? "" : "s"} passed</span>}
        </p>
        <div className="pl-end-actions">
          {next && (
            <Link className="pl-btn pl-btn-primary" href={`/lesson/${next.id}`}>
              Next lesson
            </Link>
          )}
          <button className="pl-btn" onClick={onReplay}>Replay</button>
          {hasMine && <button className="pl-btn" onClick={onCompare}>Compare with my version</button>}
          <button className="pl-splash-skip" onClick={onClose}>Close</button>
        </div>
        {next && <p className="pl-end-next">Up next: {next.title}</p>}
      </div>
    </div>
  );
}
