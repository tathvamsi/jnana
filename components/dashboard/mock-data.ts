export interface DashboardChallengeMock {
  title: string;
  prompt: string;
  minutes: number;
  xp: number;
  href: string;
}

export interface DashboardMockData {
  weeklyMinutes: number;
  dailyGoalMinutes: number;
  minutesToday: number;
  bestStreak: number;
  lessonsTrend: readonly number[];
  weeklyMinutesTrend: readonly number[];
  heroStarterCode: readonly string[];
  weeklyActivity: readonly ("done" | "today" | "upcoming")[];
  challenge: DashboardChallengeMock;
}

/** Replace this hook with real activity, goal, challenge and best-streak endpoints when available. */
export function useDashboardMockData(): DashboardMockData {
  return DASHBOARD_MOCK_DATA;
}

export const DASHBOARD_MOCK_DATA: DashboardMockData = {
  weeklyMinutes: 84,
  dailyGoalMinutes: 20,
  minutesToday: 10,
  bestStreak: 7,
  lessonsTrend: [4, 8, 7, 13, 11, 18],
  weeklyMinutesTrend: [3, 7, 6, 12, 14, 20],
  heroStarterCode: ["const idea = 'learn by building';", "const project = create(idea);", "console.log(project);", "", "// Your turn: change the code"],
  weeklyActivity: ["done", "done", "today", "upcoming", "upcoming", "upcoming", "upcoming"],
  challenge: {
    title: "Swap two variables",
    prompt: "Can you exchange the values without losing either one?",
    minutes: 5,
    xp: 25,
    href: "/lesson/practice-variables",
  },
};
