"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type MouseEvent } from "react";
import { AppShell as AstryxAppShell } from "@astryxdesign/core/AppShell";
import type { SearchItem } from "@/lib/learn/search";
import { createStore } from "@/lib/player/store";
import styles from "./shell.module.css";
import { CommandPalette } from "./command-palette";
import { Sidebar, type ShellCourse } from "./sidebar";
import { TopBar } from "./top-bar";

const bool = (value: unknown): value is boolean => typeof value === "boolean";
const collapsedStore = createStore(() => window.localStorage, () => "codescrim:sidebar-collapsed", bool);
const railMedia = () => window.matchMedia("(min-width: 1024px) and (max-width: 1279px)");
const subscribeRail = (callback: () => void) => {
  const media = railMedia();
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getRail = () => railMedia().matches;

interface Props {
  courses: ShellCourse[];
  searchItems: SearchItem[];
  children: ReactNode;
}

/** The frame around every learning page: announcement, top search, sidebar, then the page. */
export function AppShell({ courses, searchItems, children }: Props) {
  const collapsed = useSyncExternalStore(collapsedStore.subscribe, () => collapsedStore.load("x") ?? false, () => false);
  const tabletRail = useSyncExternalStore(subscribeRail, getRail, () => false);
  const effectiveCollapsed = collapsed || tabletRail;
  const [palette, setPalette] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sidebar = <Sidebar courses={courses} collapsed={effectiveCollapsed} onCollapsedChange={(next) => collapsedStore.save("x", next)} />;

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

  return (
    <div className={styles.root} data-collapsed={effectiveCollapsed}>
      <AstryxAppShell
        variant="surface"
        contentPadding={0}
        mobileNav={false}
        topNav={<TopBar collapsed={effectiveCollapsed} onCollapsedChange={(next) => collapsedStore.save("x", next)} onOpenPalette={() => setPalette(true)} onToggleSidebar={() => setDrawerOpen((open) => !open)} />}
        sideNav={sidebar}
      >
        <section className={styles.content}><section className={styles.glow}>{children}</section></section>
      </AstryxAppShell>
      {drawerOpen && <MobileDrawer onClose={() => setDrawerOpen(false)}><Sidebar courses={courses} collapsed={false} onCollapsedChange={() => undefined} onNavigate={() => setDrawerOpen(false)} /></MobileDrawer>}
      <CommandPalette items={searchItems} open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}

function MobileDrawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose();
  };
  return <dialog ref={dialog} className={styles.drawerDialog} aria-label="Navigation menu" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={closeOnBackdrop}>{children}</dialog>;
}
