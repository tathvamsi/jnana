"use client";

import { useSyncExternalStore } from "react";
import { createProfileStore, emptyProfile, type Profile } from "@/lib/player/profile";

/** One store for the whole app, so the player and the dashboard never disagree. */
export const profileStore = createProfileStore(() => window.localStorage);

export function useProfile(): Profile {
  return useSyncExternalStore(profileStore.subscribe, profileStore.load, () => emptyProfile);
}
