"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppShell as AstryxAppShell } from "@astryxdesign/core/AppShell";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Kbd } from "@astryxdesign/core/Kbd";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TopNav } from "@astryxdesign/core/TopNav";
import { JnanaLogo } from "@/components/brand/jnana-logo";
import { ThemeButton } from "@/components/theme-switcher";
import type { SearchItem } from "@/lib/learn/search";
import { createStore } from "@/lib/player/store";
import styles from "./shell.module.css";
import { UserMenu } from "./user-menu";
import { CommandPalette } from "./command-palette";
import { iconOf } from "./icons";
import { Sidebar, type ShellCourse } from "./sidebar";

export interface Announcement {
  id: string;
  text: string;
  href: string;
  cta: string;
}

const bool = (value: unknown): value is boolean => typeof value === "boolean";
const text = (value: unknown): value is string => typeof value === "string";
const collapsedStore = createStore(() => window.localStorage, () => "jnana:sidebar-collapsed", bool);
const dismissedStore = createStore(() => window.localStorage, () => "jnana:announcement-dismissed", text);
const SearchIcon = iconOf("search");

interface Props {
  courses: ShellCourse[];
  searchItems: SearchItem[];
  announcement: Announcement | null;
  children: ReactNode;
}

/** The frame around every learning page: announcement, top search, sidebar, then the page. */
export function AppShell({ courses, searchItems, announcement, children }: Props) {
  const collapsed = useSyncExternalStore(collapsedStore.subscribe, () => collapsedStore.load("x") ?? false, () => false);
  // Hidden on the server and until storage is read, so a dismissed bar never flashes.
  const dismissed = useSyncExternalStore(dismissedStore.subscribe, () => dismissedStore.load("x"), () => announcement?.id ?? null);
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showBar = announcement !== null && dismissed !== announcement.id;

  return (
    <div className={styles.root}>
      <AstryxAppShell
        variant="surface"
        contentPadding={6}
        banner={
          showBar ? (
            <Banner
              status="info"
              title={announcement.text}
              isDismissable
              dismissLabel="Dismiss announcement"
              onDismiss={() => dismissedStore.save("x", announcement.id)}
              endContent={<Button label={`${announcement.cta}`} href={announcement.href} size="sm" />}
            />
          ) : undefined
        }
        topNav={
          <TopNav
            heading={<span className={styles.mobileOnly}><Link href="/" aria-label="Jnana home"><JnanaLogo lockup width={104} /></Link></span>}
            centerContent={
              <HStack gap={2} align="center" width="100%" maxWidth={640}>
              <TextInput
                label="Search"
                isLabelHidden
                type="search"
                width={460}
                startIcon={<SearchIcon width={16} height={16} />}
                placeholder="Search courses, lessons, topics..."
                value=""
                isReadOnly
                onClick={() => setPalette(true)}
                onKeyDown={(event) => event.key === "Enter" && setPalette(true)}
              />
              <Kbd keys="mod+K" />
              </HStack>
            }
            endContent={<HStack gap={1} align="center"><span className={styles.mobileOnly}><IconButton label="Open search" variant="ghost" icon={<SearchIcon width={18} height={18} />} onClick={() => setPalette(true)} /></span><ThemeButton /><UserMenu /></HStack>}
          />
        }
        sideNav={
          <Sidebar
            courses={courses}
            collapsed={collapsed}
            onCollapsedChange={(next) => collapsedStore.save("x", next)}
          />
        }
      >
        <div className={styles.glow}>{children}</div>
      </AstryxAppShell>
      <CommandPalette items={searchItems} open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
