import { Button } from "@astryxdesign/core/Button";
import { allPassed, friendlyError, type CheckReport } from "@/lib/player/checker";

interface Props {
  prompt: string;
  hint: string;
  hintShown: boolean;
  completed: boolean;
  report?: CheckReport;
  feedback?: string | null;
  usingSavedCopy: boolean;
  /** Whether the lesson ends at this challenge. */
  last: boolean;
  /** XP just earned for passing, if any. */
  xp?: number;
  onHint: () => void;
  onContinue: () => void;
}

/** The task card: a side card on a wide screen, a bottom sheet on a narrow one. */
export function ChallengePanel(props: Props) {
  const { report } = props;
  const passed = report !== undefined && allPassed(report);

  return (
    <div role="status" aria-label="Challenge" className="pl-challenge" data-passed={passed}>
      <div className="pl-challenge-head">
        <span className="pl-challenge-tag">
          <i aria-hidden="true" /> Your turn
        </span>
        {props.completed && <span className="pl-done">Completed ✓</span>}
        {passed && props.xp ? <span className="pl-xp">+{props.xp} XP</span> : null}
      </div>
      <p className="pl-prompt">{props.prompt}</p>
      {props.usingSavedCopy && (
        <p className="pl-note">
          You are working in your saved version. “Reset to teacher&apos;s code” starts it afresh.
        </p>
      )}
      {props.hintShown && <p className="pl-hint">💡 {props.hint}</p>}

      {report?.timedOut && (
        <p className="pl-bad">Your code took too long to finish. Look for a loop that never ends.</p>
      )}
      {report?.codeError && <p className="pl-bad">Your code has an error. {friendlyError(report.codeError)}</p>}
      {report && (
        <ul aria-label="Test results" className="pl-results">
          {report.results.map((result, i) => (
            <li key={i} data-passed={result.passed}>
              {result.passed ? "✓ Passed: " : "✗ Not yet: "}
              {result.description}
              {result.error && !report.codeError && <span>{friendlyError(result.error)}</span>}
            </li>
          ))}
        </ul>
      )}
      {props.feedback && <p className="pl-note">{props.feedback}</p>}

      <div className="pl-challenge-actions">
        <Button aria-expanded={props.hintShown} onClick={props.onHint} label={props.hintShown ? "Hide hint" : "Show hint"} />
        {passed &&
          (props.last ? (
            <p className="pl-done">Well done. Lesson complete.</p>
          ) : (
            <Button variant="primary" onClick={props.onContinue} label="Watch the solution" />
          ))}
      </div>
    </div>
  );
}

/** A short burst of sparks. A new `burst` number plays it again. Pure CSS, so it costs nothing at rest. */
export function Sparks({ burst }: { burst: number }) {
  if (burst === 0) return null;
  return (
    <div key={burst} className="pl-sparks" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--angle": `${i * 18}deg`,
              "--dist": `${80 + (i % 4) * 28}px`,
              "--hue": ["var(--color-accent)", "var(--color-info)", "var(--color-text-pink)"][i % 3],
              "--delay": `${(i % 5) * 30}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
