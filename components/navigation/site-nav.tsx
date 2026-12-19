"use client";

import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { CodeScrimLogo } from "@/components/brand/codescrim-logo";
import { ThemeSwitcher } from "@/components/theme-switcher";

/** The bar on the public landing page. Inside the app, the sidebar replaces it. */
export function SiteNav() {
  return (
    <HStack as="header" justify="between" align="center" paddingBlock={3} gap={3}>
      <Link href="/" aria-label="CodeScrim home"><CodeScrimLogo theme="auto" /></Link>
      <HStack gap={3} align="center">
        <ThemeSwitcher />
        <Button variant="primary" label="Open dashboard" href="/" />
      </HStack>
    </HStack>
  );
}
