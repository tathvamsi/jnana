"use client";

import { Avatar } from "@astryxdesign/core/Avatar";
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { iconOf } from "./icons";
import styles from "./shell.module.css";

const DocsIcon = iconOf("docs");
const SupportIcon = iconOf("support");
const KeysIcon = iconOf("code");

/** The learner's avatar and the menu behind it. There are no accounts yet, so it holds help and the shortcut list. */
export function UserMenu() {
  return (
    <DropdownMenu
      placement="below"
      alignment="end"
      menuWidth={220}
      renderTrigger={(props) => (
        <button type="button" {...props} className={styles.avatarButton} aria-label="Account menu" title="Account menu">
          <Avatar name="Guest learner" size="sm" tooltip={false} />
        </button>
      )}
    >
      <DropdownMenuItem label="Docs" href="/docs" icon={DocsIcon} />
      <DropdownMenuItem label="Keyboard shortcuts" href="/docs#keys" icon={KeysIcon} />
      <DropdownMenuDivider />
      <DropdownMenuItem label="Support" href="/support" icon={SupportIcon} />
    </DropdownMenu>
  );
}
