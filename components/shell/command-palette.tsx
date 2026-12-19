"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { CommandPalette as AstryxPalette } from "@astryxdesign/core/CommandPalette";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { search, type SearchItem, type SearchKind } from "@/lib/learn/search";

const KIND: Record<SearchKind, string> = { course: "Course", lesson: "Lesson", topic: "Topic", page: "Page" };
type Result = { id: string; label: string; item: SearchItem };

/** Ctrl/Cmd+K: find a course, lesson, topic or page and open it. Ranking is CodeScrim's own (lib/learn/search). */
export function CommandPalette({ items, open, onClose }: { items: SearchItem[]; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const source = useMemo(
    () => ({
      search: (query: string): Result[] => search(items, query, 10).map((item) => ({ id: item.id, label: item.title, item })),
      bootstrap: (): Result[] => search(items, "", 10).map((item) => ({ id: item.id, label: item.title, item })),
    }),
    [items],
  );
  const open_ = (id: string) => {
    const hit = items.find((i) => i.id === id);
    if (!hit) return;
    onClose();
    router.push(hit.href);
  };

  return (
    <AstryxPalette<Result>
      label="Search"
      isOpen={open}
      onOpenChange={(next) => !next && onClose()}
      searchSource={source}
      onValueChange={open_}
      emptySearchText="Nothing matches. Try a topic like “functions”."
      renderItem={(result) => (
        <HStack justify="between" align="center" gap={3}>
          <VStack gap={0.5}>
            <Text weight="semibold">{result.item.title}</Text>
            <Text type="supporting" color="secondary">{result.item.hint}</Text>
          </VStack>
          <Badge variant="neutral" label={KIND[result.item.kind]} />
        </HStack>
      )}
    />
  );
}
