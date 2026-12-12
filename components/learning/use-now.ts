"use client";

import { useSyncExternalStore } from "react";

const loadedAt = Date.now();
const never = () => () => {};

/** The time the page loaded, or null while rendering on the server, so that "3 days ago" never mismatches. */
export function useNow(): number | null {
  return useSyncExternalStore(never, () => loadedAt, () => null);
}
