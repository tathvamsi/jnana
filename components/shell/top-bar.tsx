"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Kbd } from "@astryxdesign/core/Kbd";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TopNav } from "@astryxdesign/core/TopNav";
import { CodeScrimLogo } from "@/components/brand/codescrim-logo";
import { ThemeButton } from "@/components/theme-switcher";
import { iconOf } from "./icons";
import { UserMenu } from "./user-menu";
import styles from "./shell.module.css";

const SearchIcon = iconOf("search");
const BellIcon = iconOf("bell");
const MonitorIcon = iconOf("monitor");
const AskIcon = iconOf("ask");
const MenuIcon = iconOf("hamburger");
const ToggleIcon = iconOf("chevronLeft");

export interface TopBarProps {
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onOpenPalette: () => void;
  onToggleSidebar: () => void;
}

export function TopBar({ collapsed, onCollapsedChange, onOpenPalette, onToggleSidebar }: TopBarProps) {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const togglePresentation = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  return (
    <TopNav
      className={styles.topNav}
      data-rail={collapsed ? "collapsed" : "expanded"}
      heading={
        <span className={styles.brand}>
          <Link href="/" aria-label="CodeScrim home"><CodeScrimLogo compact={collapsed} lockup={!collapsed} width={collapsed ? 20 : 108} /></Link>
          <button
            className={styles.sidebarToggle}
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => onCollapsedChange(!collapsed)}
          >
            <ToggleIcon width={18} height={18} style={{ transform: collapsed ? "scaleX(-1)" : undefined }} />
          </button>
        </span>
      }
      centerContent={
        <HStack className={styles.searchGroup} gap={2} align="center" width="100%">
          <TextInput label="Search" isLabelHidden type="search" controlClassName={styles.searchControl} startIcon={<SearchIcon width={16} height={16} />} placeholder="Search courses, lessons, topics..." value="" isReadOnly onClick={onOpenPalette} onKeyDown={(event) => event.key === "Enter" && onOpenPalette()} />
          <Kbd className={styles.searchShortcut} keys="mod+K" />
        </HStack>
      }
      endContent={
        <HStack className={styles.topActions} gap={2} align="center">
          <span className={styles.mobileMenu}><IconButton label="Open navigation menu" tooltip="Open navigation menu" variant="ghost" icon={<MenuIcon width={18} height={18} />} onClick={onToggleSidebar} /></span>
          <span className={styles.mobileSearch}><IconButton label="Open search" tooltip="Search courses and lessons" variant="ghost" icon={<SearchIcon width={18} height={18} />} onClick={onOpenPalette} /></span>
          <Button className={styles.askButton} label="Ask AI" variant="ghost" size="sm" href="/ask" icon={<AskIcon width={16} height={16} />} />
          <span className={styles.themeButton}><ThemeButton /></span>
          <IconButton label="Toggle presentation mode" tooltip="Toggle presentation mode" variant="ghost" icon={<MonitorIcon width={18} height={18} />} onClick={togglePresentation} />
          <span className={styles.noticeWrap}>
            <IconButton label="Notifications" tooltip="Notifications" variant="ghost" icon={<BellIcon width={18} height={18} />} aria-expanded={noticeOpen} onClick={() => setNoticeOpen((open) => !open)} />
            {noticeOpen && <span className={styles.noticePopover} role="status">You're all caught up.</span>}
          </span>
          <UserMenu />
        </HStack>
      }
    />
  );
}
