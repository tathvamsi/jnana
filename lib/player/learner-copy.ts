/** The learner's own version of a lesson's files, kept in localStorage. */
import { createStore } from "./store";

export type LearnerCopy = Readonly<Record<string, string>>;

export const copyKey = (lessonId: string) => `codescrim:copy:${lessonId}`;

const isCopy = (value: unknown): value is LearnerCopy =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((v) => typeof v === "string");

export const createCopyStore = (storage: Parameters<typeof createStore>[0]) =>
  createStore(storage, copyKey, isCopy);
