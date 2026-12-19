"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { VStack } from "@astryxdesign/core/VStack";
import { ProgressRing } from "@/components/dashboard/progress-ring";
import { useJourney } from "@/components/learning/use-journey";
import { courseProgress, courseStatus } from "@/lib/player/journey";
import type { Plan } from "@/lib/curriculum/plan";
import { iconOf, type IconName } from "./icons";

export interface ShellCourse {
  id: string;
  title: string;
  mark: string;
  plan: Plan;
}

const NAMES: IconName[] = ["home", "topics", "courses", "paths", "ask", "teams", "docs", "roadmap", "support", "community", "chevronLeft"];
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
  onNavigate?: () => void;
}

/** The left rail: who is learning, where to go, what they follow, and the two calls to action. */
export function Sidebar({ courses, collapsed, onCollapsedChange, onNavigate }: Props) {
  const pathname = usePathname();
  const journey = useJourney();
  const [more, setMore] = useState(false);
  const following = courses.filter((c) => courseStatus(c.plan, journey) !== "new");

  const item = ([label, href, icon, beta]: [string, string, IconName, boolean?]) => (
    <SideNavItem key={href} label={label} href={href} onClick={onNavigate} icon={ICON[icon]} isSelected={isActive(pathname, href)} endContent={beta ? <Badge variant="info" label="BETA" /> : undefined} />
  );

  return (
    <SideNav
      aria-label="Sidebar"
      collapsible={{ isCollapsed: collapsed, onCollapsedChange, hasButton: false }}
      footer={
        <VStack gap={2} className="sidebar-footer">
          <Button variant="ghost" label="Join the community" href="/support#community" icon={<ICON.community width={18} height={18} />} isIconOnly={collapsed} />
        </VStack>
      }
    >
      <SideNavSection title="Main">
        <nav aria-label="Primary">{PRIMARY.map(item)}</nav>
      </SideNavSection>
      <SideNavSection title="Following">
        {following.length > 0 ? (
          following.map((c) => {
            const progress = courseProgress(c.plan, journey);
            return <SideNavItem key={c.id} label={c.title} href={`/course/${c.id}`} onClick={onNavigate} icon={ICON.courses} isSelected={pathname === `/course/${c.id}`} endContent={<ProgressRing value={progress.percent} size="small" label={`${c.title} progress`} />} />;
          })
        ) : (
          <span className="sidebar-empty">Start a course to see it here.</span>
        )}
      </SideNavSection>
      <div className="sidebar-divider" />
      <SideNavSection title="More">
        <nav aria-label="More">
          {SECONDARY.map(item)}
          {more && MORE.map(item)}
          <SideNavItem label={more ? "Show less" : "Show more"} icon={<ICON.chevronLeft width={18} height={18} />} onClick={() => setMore(!more)} />
        </nav>
      </SideNavSection>
    </SideNav>
  );
}
