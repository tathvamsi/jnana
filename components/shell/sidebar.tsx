"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { Link as TextLink } from "@astryxdesign/core/Link";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { JnanaLogo } from "@/components/brand/jnana-logo";
import { StreakChip } from "@/components/jnana/streak-chip";
import { useJourney } from "@/components/learning/use-journey";
import { useProfile } from "@/components/learning/use-profile";
import { courseStatus, DAILY_GOAL_LESSONS, finishedOn } from "@/lib/player/journey";
import { dayOf } from "@/lib/player/profile";
import type { Plan } from "@/lib/curriculum/plan";
import { iconOf, type IconName } from "./icons";

export interface ShellCourse {
  id: string;
  title: string;
  mark: string;
  plan: Plan;
}

const NAMES: IconName[] = ["home", "topics", "courses", "paths", "ask", "teams", "docs", "roadmap", "support", "more", "community", "plus", "chevronLeft"];
const ICON = Object.fromEntries(NAMES.map((n) => [n, iconOf(n)])) as Record<IconName, ReturnType<typeof iconOf>>;

const PRIMARY: [string, string, IconName, boolean?][] = [
  ["Home", "/", "home"],
  ["Topics", "/topics", "topics"],
  ["Courses", "/courses", "courses"],
  ["Career Paths", "/paths", "paths"],
  ["Ask AI", "/ask", "ask", true],
];
const SECONDARY: [string, string, IconName][] = [
  ["Teams", "/teams", "teams"],
  ["Docs", "/docs", "docs"],
  ["Roadmap", "/roadmap", "roadmap"],
  ["Support", "/support", "support"],
];
const MORE: [string, string, IconName][] = [
  ["Design system", "/design", "topics"],
  ["Keyboard shortcuts", "/docs#keys", "docs"],
];

const isActive = (pathname: string, href: string) => {
  const path = href.split("#")[0];
  return pathname === path || pathname.startsWith(`${path}/`) || (path === "/courses" && pathname.startsWith("/course/"));
};

interface Props {
  courses: ShellCourse[];
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}

/** The left rail: who is learning, where to go, what they follow, and the two calls to action. */
export function Sidebar({ courses, collapsed, onCollapsedChange }: Props) {
  const pathname = usePathname();
  const journey = useJourney();
  const profile = useProfile();
  const [more, setMore] = useState(false);
  const following = courses.filter((c) => courseStatus(c.plan, journey) !== "new");
  const today = finishedOn(journey, dayOf(new Date()));
  const goal = Math.min(100, Math.round((today / DAILY_GOAL_LESSONS) * 100));

  const item = ([label, href, icon, beta]: [string, string, IconName, boolean?]) => (
    <SideNavItem key={href} label={label} href={href} icon={ICON[icon]} isSelected={isActive(pathname, href)} endContent={beta ? <Badge variant="info" label="BETA" /> : undefined} />
  );

  return (
    <SideNav
      aria-label="Sidebar"
      collapsible={{ isCollapsed: collapsed, onCollapsedChange, hasButton: false }}
      header={<Link href="/" aria-label="Jnana home">{collapsed ? <JnanaLogo compact /> : <JnanaLogo lockup />}</Link>}
      topContent={
        <HStack gap={3} align="center">
          <Avatar name="Guest learner" size="md" tooltip={false} />
          {!collapsed && (
            <VStack gap={1}>
              <Text weight="semibold">Guest learner</Text>
              <StreakChip days={profile.streak} goalPercent={goal} goalLabel={`Daily goal: ${today} of ${DAILY_GOAL_LESSONS} lesson`} />
            </VStack>
          )}
        </HStack>
      }
      footer={
        <VStack gap={2} padding={2}>
          {!collapsed && (
            <HStack gap={3}>
              <TextLink href="/privacy" color="secondary">Privacy</TextLink>
              <TextLink href="/terms" color="secondary">Terms</TextLink>
            </HStack>
          )}
          <Button variant="primary" label="Join the community" href="/support#community" icon={<ICON.community width={18} height={18} />} isIconOnly={collapsed} />
          <Button variant="ghost" label={collapsed ? "Expand sidebar" : "Collapse sidebar"} icon={<ICON.chevronLeft width={18} height={18} style={{ transform: collapsed ? "scaleX(-1)" : undefined }} />} isIconOnly={collapsed} onClick={() => onCollapsedChange(!collapsed)} />
        </VStack>
      }
    >
      <SideNavSection title="Learn" isHeaderHidden>
        <nav aria-label="Primary">{PRIMARY.map(item)}</nav>
      </SideNavSection>
      <SideNavSection title="Following">
        {following.length > 0 ? (
          following.map((c) => <SideNavItem key={c.id} label={c.title} href={`/course/${c.id}`} icon={ICON.courses} isSelected={pathname === `/course/${c.id}`} />)
        ) : (
          <Text type="supporting" color="secondary">Courses you start show up here.</Text>
        )}
      </SideNavSection>
      <Divider />
      <SideNavSection title="More">
        <nav aria-label="More">
          {SECONDARY.map(item)}
          {more && MORE.map(item)}
          <SideNavItem label={more ? "Show less" : "Show more"} icon={ICON.more} onClick={() => setMore(!more)} />
        </nav>
      </SideNavSection>
    </SideNav>
  );
}
