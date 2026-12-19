/** Which challenges the learner has passed, kept in localStorage. */
import { createStore } from "./store";

export const progressKey = (lessonId: string) => `codescrim:done:${lessonId}`;

const isIndexList = (value: unknown): value is readonly number[] =>
  Array.isArray(value) && value.every((v) => Number.isInteger(v) && v >= 0);

/** Challenges are identified by their position in the lesson. */
export const createProgressStore = (storage: Parameters<typeof createStore>[0]) =>
  createStore(storage, progressKey, isIndexList);
