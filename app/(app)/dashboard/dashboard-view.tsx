"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { DashCourseCard, DashScrimCard } from "@/components/learning/dash-cards";
import { ResumeCard } from "@/components/learning/resume-card";
import { useJourney } from "@/components/learning/use-journey";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import styles from "@/components/learning/dash.module.css";
import { iconOf } from "@/components/shell/icons";
import type { Plan } from "@/lib/curriculum/plan";
import type { CourseCard, ScrimCard } from "@/lib/learn/catalog";
import { countsOf, entriesOf, filterEntries, inTab, sortEntries } from "@/lib/learn/dashboard-items";
import { defaultQuery, parseQuery, TABS, toSearch, type DashboardQuery, type Sort } from "@/lib/learn/dashboard-query";
import { answer, dismiss, GOALS, isOnboarding, shouldShow, SOURCES, stepOf, type Onboarding } from "@/lib/learn/onboarding";
import { pickResume } from "@/lib/learn/resume";
import { createStore } from "@/lib/player/store";

const TAB_LABEL = { recent: "Recent", discover: "Discover", started: "Started", completed: "Completed" } as const;
const SORT_LABEL: Record<Sort, string> = { recent: "Last interacted", newest: "Newest", popular: "Popular" };
const EMPTY = {
  recent: "Nothing played yet. Start a lesson and it shows up here.",
  discover: "You have started everything. More arrive as they are written.",
  started: "No course in progress. Press play on a lesson to begin one.",
  completed: "Nothing finished yet. Complete every lesson of a course and it moves here.",
} as const;

const GridIcon = iconOf("topics");
const ListIcon = iconOf("menu");
const NOT_ANSWERED: Onboarding = {};
const onboardingStore = createStore(() => window.localStorage, () => "jnana:onboarding", isOnboarding);

export function DashboardView({ cards, plans, scrims }: { cards: CourseCard[]; plans: Record<string, Plan>; scrims: ScrimCard[] }) {
  const journey = useJourney();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = parseQuery(params);
  const saved = useSyncExternalStore(onboardingStore.subscribe, () => onboardingStore.load("x") ?? NOT_ANSWERED, () => null);

  // The address is the source of truth. history.replaceState keeps it in step without asking the server again.
  const setQuery = (patch: Partial<DashboardQuery>) => {
    window.history.replaceState(null, "", `${pathname}${toSearch({ ...query, ...patch })}`);
  };

  const entries = useMemo(() => entriesOf(cards, plans, scrims, journey), [cards, plans, scrims, journey]);
  const counts = countsOf(entries);
  const inThisTab = entries.filter((e) => inTab(e, query.tab));
  const shown = sortEntries(filterEntries(inThisTab, query.q), query.sort);
  const hasStarted = Object.keys(journey.lessons).length > 0;
  const step = saved ? stepOf(saved) : null;
  const resume = useMemo(() => pickResume(entries, journey), [entries, journey]);
  // A thin tab is topped up with things the learner has not started, courses first.
  const recommended = useMemo(() => {
    const open = entries.filter((e) => e.status === "new" && !shown.some((s) => s.key === e.key));
    return [...open.filter((e) => e.kind === "course"), ...open.filter((e) => e.kind === "scrim")].slice(0, 3);
  }, [entries, shown]);

  const save = (next: Onboarding) => onboardingStore.save("x", next);

  return (
    <VStack gap={6} paddingBlock={4} className={styles.page}>
      <VStack gap={3} align="center">
        <Heading level={1} className={styles.title}>Your <span className={styles.gradientWord}>Dashboard</span></Heading>
        <p className={styles.subtitle}>Pick up where you left off, continue your courses, or discover something new.</p>
      </VStack>

      {resume && <ResumeCard resume={resume} />}

      {saved && step !== null && shouldShow(saved, hasStarted) && (
        <Card variant="muted" aria-label="Two quick questions" role="region">
          <VStack gap={3}>
            <HStack justify="between" align="center">
              <Text type="label" color="accent">Step {step} of 2</Text>
              <IconButton label="Dismiss these questions" variant="ghost" size="sm" icon={<Icon icon="close" />} onClick={() => save(dismiss(saved))} />
            </HStack>
            <Heading level={2}>{step === 1 ? "How did you find Jnana?" : "What brings you here?"}</Heading>
            <HStack gap={2} wrap="wrap" role="group" aria-label={step === 1 ? "How you found Jnana" : "Your goal"}>
              {(step === 1 ? SOURCES : GOALS).map((option) => (
                <Button key={option} label={option} onClick={() => save(answer(saved)(option))} />
              ))}
            </HStack>
            <Text type="supporting" color="secondary">Optional. Saved only in this browser.</Text>
          </VStack>
        </Card>
      )}

      <TabList role="tablist" aria-label="Your learning" value={query.tab} onChange={(tab) => setQuery({ tab: tab as DashboardQuery["tab"] })} hasDivider>
        {TABS.map((tab) => (
          <Tab key={tab} value={tab} label={TAB_LABEL[tab]} panelId="dash-panel" endContent={<span className={`${styles.count} ${query.tab === tab ? styles.countActive : ""}`}>{counts[tab]}</span>} />
        ))}
      </TabList>

      <HStack gap={3} align="end" wrap="wrap">
        <SegmentedControl label="Layout" value={query.view} onChange={(view) => setQuery({ view: view as DashboardQuery["view"] })}>
          <SegmentedControlItem value="grid" label="Grid view" isLabelHidden icon={<GridIcon width={16} height={16} />} />
          <SegmentedControlItem value="list" label="List view" isLabelHidden icon={<ListIcon width={16} height={16} />} />
        </SegmentedControl>
        <TextInput label="Filter results" isLabelHidden type="search" startIcon="search" placeholder={`Filter ${inThisTab.length} results...`} value={query.q} onChange={(q) => setQuery({ q })} />
        <Selector label="Sort by" isLabelHidden value={query.sort} onChange={(sort) => sort && setQuery({ sort: sort as Sort })} options={(Object.keys(SORT_LABEL) as Sort[]).map((s) => ({ value: s, label: SORT_LABEL[s] }))} />
      </HStack>

      <Grid id="dash-panel" role="tabpanel" columns={query.view === "list" ? 1 : { minWidth: 380, max: 2 }} gap={4} data-view={query.view}>
        {shown.map((entry) => entry.kind === "course" ? <DashCourseCard key={entry.key} entry={entry} journey={journey} /> : <DashScrimCard key={entry.key} scrim={entry.scrim} />)}
      </Grid>
      {shown.length === 0 && (
        <VStack gap={2} align="center" padding={6}>
          <Text color="secondary">{query.q ? `Nothing in ${TAB_LABEL[query.tab]} matches “${query.q}”.` : EMPTY[query.tab]}</Text>
          {(query.q || query.tab !== defaultQuery.tab) && <Button label="Show Recent" onClick={() => setQuery({ ...defaultQuery, sort: query.sort, view: query.view })} />}
        </VStack>
      )}
      {shown.length < 4 && !query.q && recommended.length > 0 && (
        <VStack gap={4} as="section" aria-label="Recommended for you">
          <h2 className={styles.recommended}>Recommended for you</h2>
          <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
            {recommended.map((entry) => entry.kind === "course" ? <DashCourseCard key={entry.key} entry={entry} journey={journey} testId="rec-card" /> : <DashScrimCard key={entry.key} scrim={entry.scrim} testId="rec-card" />)}
          </Grid>
        </VStack>
      )}
    </VStack>
  );
}
