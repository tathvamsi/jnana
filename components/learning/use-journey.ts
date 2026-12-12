"use client";

import { useSyncExternalStore } from "react";
import { createJourneyStore, emptyJourney, type Journey } from "@/lib/player/journey";

export const journeyStore = createJourneyStore(() => window.localStorage);

/** The learner's progress. Empty on the server and until the browser has read it. */
export function useJourney(): Journey {
  return useSyncExternalStore(journeyStore.subscribe, journeyStore.load, () => emptyJourney);
}
