/** File contents by path. */
export type Files = ReadonlyMap<string, string>;

/**
 * One edit to one file. Offsets are UTF-16 code units, the same positions
 * CodeMirror uses. `from === to` is a pure insert.
 */
export interface Edit {
  file: string;
  from: number;
  to: number;
  insert: string;
}

export type EditStep =
  | { kind: "type"; file: string; text: string; at?: number }
  | { kind: "replace"; file: string; find: string; with: string };

export type Resolved = { ok: true; edit: Edit } | { ok: false; error: string };

/** Works out where an edit step lands in the current files. */
export function resolveEdit(files: Files, step: EditStep): Resolved {
  const content = files.get(step.file);
  if (content === undefined) return fail(`unknown file "${step.file}"`);

  if (step.kind === "replace") {
    const from = content.indexOf(step.find);
    if (from === -1) return fail(`"${step.find}" not found in ${step.file}`);
    if (content.indexOf(step.find, from + 1) !== -1) {
      return fail(`"${step.find}" appears more than once in ${step.file}`);
    }
    const to = from + step.find.length;
    return { ok: true, edit: { file: step.file, from, to, insert: step.with } };
  }

  let from = content.length;
  if (step.at !== undefined) {
    const lines = content.split("\n");
    if (step.at > lines.length) {
      return fail(`line ${step.at} is past the end of ${step.file}`);
    }
    from = lines.slice(0, step.at - 1).reduce((n, line) => n + line.length + 1, 0);
  }
  return { ok: true, edit: { file: step.file, from, to: from, insert: step.text } };
}

/** Returns new files with the edit applied. The input is not changed. */
export function applyEdit(files: Files, edit: Edit): Files {
  const content = files.get(edit.file) ?? "";
  const next = content.slice(0, edit.from) + edit.insert + content.slice(edit.to);
  return new Map(files).set(edit.file, next);
}

function fail(error: string): Resolved {
  return { ok: false, error };
}
