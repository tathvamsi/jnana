/** Shared by the timeline tests. */
import example from "@/content/lessons/js-variables.json";
import { parseLesson } from "./legacy";

export const exampleScript = parseLesson(example);

const longLine = 'const message = "hello from a fairly long line of code";\n';

/** Long enough for many snapshots, with several files and every step kind. */
export const busyScript = parseLesson({
  id: "busy",
  title: "Busy",
  topic: "testing",
  level: "advanced",
  language: "javascript",
  files: [
    { path: "main.js", content: "// start\n" },
    { path: "style.css", content: "body {\n}\n" },
  ],
  steps: [
    { kind: "type", file: "main.js", text: longLine },
    { kind: "say", text: "Now the style sheet." },
    { kind: "type", file: "style.css", text: "  color: red;\n", at: 2 },
    { kind: "replace", file: "style.css", find: "red", with: "rebeccapurple" },
    { kind: "open", file: "main.js" },
    { kind: "run" },
    { kind: "type", file: "main.js", text: "// emoji 🎉 stays whole\n", at: 1 },
    { kind: "replace", file: "main.js", find: "hello", with: "" },
    { kind: "say", text: "Add a few more lines." },
    { kind: "type", file: "main.js", text: longLine.replace("message", "second").repeat(3) },
    { kind: "open", file: "style.css" },
    { kind: "run" },
  ],
});
