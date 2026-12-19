/** The learner's XP and streak, kept in localStorage. Pure steps, then a store around them. */

export interface Profile {
  xp: number;
  /** Consecutive days with a visit, up to and including `lastDay`. */
  streak: number;
  /** The last day the learner visited, as YYYY-MM-DD in their own time zone. */
  lastDay: string | null;
  /** Challenges already rewarded, so that passing one again earns nothing. */
  awarded: string[];
}

export const emptyProfile: Profile = { xp: 0, streak: 0, lastDay: null, awarded: [] };

const DAY_MS = 86_400_000;
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

export const dayOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A visit today. Yesterday's streak grows, an older one starts again at 1. */
export function visit(profile: Profile, today: string): Profile {
  if (profile.lastDay === today) return profile;
  const consecutive = profile.lastDay !== null && dayNumber(today) - dayNumber(profile.lastDay) === 1;
  return { ...profile, lastDay: today, streak: consecutive ? profile.streak + 1 : 1 };
}

/** XP for a challenge, once. Returns the same object when nothing is earned. */
export function award(profile: Profile, challengeKey: string, xp: number): Profile {
  if (profile.awarded.includes(challengeKey) || xp <= 0) return profile;
  return { ...profile, xp: profile.xp + xp, awarded: [...profile.awarded, challengeKey] };
}

export function parseProfile(value: unknown): Profile {
  const v = value as Partial<Profile> | null;
  const whole = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 ? (n as number) : 0);
  if (typeof v !== "object" || v === null) return emptyProfile;
  return {
    xp: whole(v.xp),
    streak: whole(v.streak),
    lastDay: typeof v.lastDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.lastDay) ? v.lastDay : null,
    awarded: Array.isArray(v.awarded) ? v.awarded.filter((a): a is string => typeof a === "string") : [],
  };
}

type Backend = Pick<Storage, "getItem" | "setItem">;
export const profileKey = "codescrim:profile";

/** A store React can subscribe to. `load` returns the same object until something changes. */
export function createProfileStore(storage: () => Backend) {
  let current: Profile | undefined;
  const listeners = new Set<() => void>();
  const load = (): Profile => {
    if (!current) {
      try {
        current = parseProfile(JSON.parse(storage().getItem(profileKey) ?? "null"));
      } catch {
        current = emptyProfile;
      }
    }
    return current;
  };
  const change = (step: (profile: Profile) => Profile) => {
    const next = step(load());
    if (next === current) return;
    current = next;
    try {
      storage().setItem(profileKey, JSON.stringify(next));
    } catch {}
    listeners.forEach((listener) => listener());
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    load,
    visit: (today: string) => change((p) => visit(p, today)),
    award: (challengeKey: string, xp: number) => change((p) => award(p, challengeKey, xp)),
  };
}
