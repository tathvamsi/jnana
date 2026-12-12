/** The two optional questions on a new learner's dashboard. */

export const SOURCES = ["Friend", "College", "YouTube", "Instagram", "Search", "Other"] as const;
export const GOALS = ["Placements", "College exams", "Freelancing", "Just curious"] as const;

export interface Onboarding {
  source?: string;
  goal?: string;
  dismissed?: boolean;
}

/** Which question to show, or null when there is nothing left to ask. */
export const stepOf = (o: Onboarding): 1 | 2 | null => (o.dismissed ? null : !o.source ? 1 : !o.goal ? 2 : null);

/** The card is for new learners only: anyone who has played a lesson is past it. */
export const shouldShow = (o: Onboarding, hasStarted: boolean) => !hasStarted && stepOf(o) !== null;

export const answer = (o: Onboarding): ((value: string) => Onboarding) => (value) =>
  stepOf(o) === 1 ? { ...o, source: value } : stepOf(o) === 2 ? { ...o, goal: value } : o;

export const dismiss = (o: Onboarding): Onboarding => ({ ...o, dismissed: true });

export function isOnboarding(value: unknown): value is Onboarding {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (v.source === undefined || typeof v.source === "string") && (v.goal === undefined || typeof v.goal === "string") && (v.dismissed === undefined || typeof v.dismissed === "boolean");
}
