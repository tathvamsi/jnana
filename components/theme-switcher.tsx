"use client";

import { IconButton } from "@astryxdesign/core/IconButton";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { iconOf } from "./shell/icons";
import { useThemeChoice, type ThemeChoice } from "./providers";

/** Light, dark or system. Saved to localStorage by the provider. */
export function ThemeSwitcher() {
  const { choice, setChoice } = useThemeChoice();
  return (
    <SegmentedControl label="Colour theme" value={choice} onChange={(value) => setChoice(value as ThemeChoice)} size="sm">
      <SegmentedControlItem value="light" label="Light" />
      <SegmentedControlItem value="dark" label="Dark" />
      <SegmentedControlItem value="system" label="System" />
    </SegmentedControl>
  );
}

const ThemeIcons = { light: iconOf("sun"), dark: iconOf("moon"), system: iconOf("monitor") };

/** One button that cycles dark, light and system. */
export function ThemeButton() {
  const { choice, setChoice } = useThemeChoice();
  const next: ThemeChoice = choice === "dark" ? "light" : choice === "light" ? "system" : "dark";
  const Icon = ThemeIcons[choice];
  return <IconButton label={`Theme: ${choice}. Switch to ${next}`} tooltip={`Colour theme: ${choice}. Click for ${next}.`} variant="ghost" icon={<Icon width={18} height={18} />} onClick={() => setChoice(next)} />;
}
