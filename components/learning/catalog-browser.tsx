"use client";

import { useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import { CourseTile } from "@/components/learning/course-tile";
import { useJourney } from "@/components/learning/use-journey";
import type { Plan } from "@/lib/curriculum/plan";
import type { CourseCard, PathCard } from "@/lib/learn/catalog";

interface Filter<T> {
  label: string;
  test: (item: T) => boolean;
}

/** The filter bar: toggle buttons with live counts, and a search box. */
function FilterBar<T>({ filters, items, active, onActive, query, onQuery, noun }: { filters: Filter<T>[]; items: T[]; active: string; onActive: (label: string) => void; query: string; onQuery: (value: string) => void; noun: string }) {
  return (
    <HStack justify="between" align="end" gap={4} wrap="wrap">
      <ToggleButtonGroup label={`Filter ${noun}`} value={active} onChange={(value) => onActive((value as string | null) ?? "All")}>
        {filters.map((f) => (
          <ToggleButton key={f.label} value={f.label} label={`${f.label} ${items.filter(f.test).length}`} />
        ))}
      </ToggleButtonGroup>
      <TextInput label={`Search ${noun}`} isLabelHidden type="search" startIcon="search" value={query} onChange={onQuery} placeholder="Search by skill or topic" width={320} />
    </HStack>
  );
}

const Count = ({ n, one, many }: { n: number; one: string; many: string }) => <Text type="supporting" color="secondary" aria-live="polite">{n} {n === 1 ? one : many}</Text>;

const None = ({ title, detail }: { title: string; detail: string }) => <EmptyState title={title} description={detail} />;

export function CourseBrowser({ cards, plans, initialFilter = "All" }: { cards: CourseCard[]; plans: Record<string, Plan>; initialFilter?: string }) {
  const journey = useJourney();
  const [active, setActive] = useState(initialFilter);
  const [query, setQuery] = useState("");
  const filters: Filter<CourseCard>[] = [
    { label: "All", test: () => true },
    { label: "Paths", test: (c) => c.paths.length > 0 },
    { label: "Free", test: () => true },
    { label: "New", test: (c) => c.tags.includes("new") },
  ];
  const visible = useMemo(() => {
    const test = filters.find((f) => f.label === active)?.test ?? (() => true);
    const q = query.trim().toLowerCase();
    return cards.filter((c) => test(c) && `${c.title} ${c.topic} ${c.level} ${c.tags.join(" ")} ${c.blurb}`.toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, active, query]);
  return (
    <VStack gap={4}>
      <FilterBar filters={filters} items={cards} active={active} onActive={setActive} query={query} onQuery={setQuery} noun="courses" />
      <Count n={visible.length} one="course" many="courses" />
      <Grid columns={{ minWidth: 260 }} gap={4}>{visible.map((card) => <CourseTile key={card.id} card={card} plan={plans[card.id]} journey={journey} />)}</Grid>
      {visible.length === 0 && <None title="No courses match that yet." detail="Try a different search, or choose All." />}
    </VStack>
  );
}

export function PathBrowser({ paths }: { paths: PathCard[] }) {
  const [active, setActive] = useState("All");
  const [query, setQuery] = useState("");
  const filters: Filter<PathCard>[] = [
    { label: "All", test: () => true },
    { label: "Beginner", test: (p) => p.level === "beginner" },
    { label: "Intermediate", test: (p) => p.level === "intermediate" },
    { label: "Advanced", test: (p) => p.level === "advanced" },
  ];
  const test = filters.find((f) => f.label === active)?.test ?? (() => true);
  const q = query.trim().toLowerCase();
  const visible = paths.filter((p) => test(p) && `${p.title} ${p.tagline} ${p.role}`.toLowerCase().includes(q));
  return (
    <VStack gap={4}>
      <FilterBar filters={filters} items={paths} active={active} onActive={setActive} query={query} onQuery={setQuery} noun="career paths" />
      <Count n={visible.length} one="path" many="paths" />
      <Grid columns={{ minWidth: 260 }} gap={4}>
        {visible.map((path) => (
          <ClickableCard key={path.id} label={path.title} href={`/paths#${path.id}`}>
            <VStack gap={3} id={path.id}>
              <HStack justify="between" align="center"><Text type="supporting" color="secondary">Career path</Text><Badge variant="info" label={path.level} /></HStack>
              <Heading level={3}>{path.title}</Heading>
              <Text color="secondary">{path.tagline}</Text>
              <Text type="supporting" color="secondary">{path.courses} {path.courses === 1 ? "course" : "courses"} · {path.hours} hours · for a {path.role.toLowerCase()}</Text>
              <HStack gap={1} wrap="wrap">{path.outcomes.slice(0, 2).map((o) => <Badge key={o} variant="neutral" label={o} />)}</HStack>
              <Text weight="semibold" color="accent">View path ↗</Text>
            </VStack>
          </ClickableCard>
        ))}
      </Grid>
      {visible.length === 0 && <None title="No paths match that yet." detail="Try a different search, or choose All." />}
    </VStack>
  );
}

/** Course tiles with the learner's progress. */
export function CourseGrid({ cards, plans }: { cards: CourseCard[]; plans: Record<string, Plan> }) {
  const journey = useJourney();
  return <Grid columns={{ minWidth: 260 }} gap={4}>{cards.map((card) => <CourseTile key={card.id} card={card} plan={plans[card.id]} journey={journey} />)}</Grid>;
}
