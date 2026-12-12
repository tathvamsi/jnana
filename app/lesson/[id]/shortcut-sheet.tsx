"use client";

import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { SHORTCUTS } from "@/lib/player/keys";

/** The list of keyboard shortcuts, opened with ?. Esc closes it. */
export function ShortcutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog isOpen={open} onOpenChange={(next) => !next && onClose()} width={460}>
      <DialogHeader title="Keyboard shortcuts" />
      <VStack gap={4} padding={4}>
        <VStack gap={3} as="dl">
          {SHORTCUTS.map(({ keys, does }) => (
            <HStack key={does} gap={4} align="center" justify="between">
              <Text as="span">{does}</Text>
              <HStack as="dt" gap={1}>{keys.map((key) => <Kbd key={key} keys={key} />)}</HStack>
            </HStack>
          ))}
        </VStack>
        <HStack justify="end"><Button variant="primary" label="Got it" onClick={onClose} /></HStack>
      </VStack>
    </Dialog>
  );
}
