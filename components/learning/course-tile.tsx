"use client";

import { Badge } from "@astryxdesign/core/Badge";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Plan } from "@/lib/curriculum/plan";
import type { CourseCard } from "@/lib/learn/catalog";
import { courseProgress, nextLesson, type Journey } from "@/lib/player/journey";

const topicMark = (topic: string) => (topic === "JavaScript" ? "JS" : topic.slice(0, 2).toUpperCase());

/** One course in a grid: topic, size, level, tags, and the learner's place in it. */
export function CourseTile({ card, plan, journey }: { card: CourseCard; plan?: Plan; journey: Journey }) {
  const progress = plan ? courseProgress(plan, journey) : null;
  const next = plan ? nextLesson(plan, journey) : null;
  const started = (progress?.done ?? 0) > 0 || card.lessonIds.some((id) => journey.lessons[id]);
  return (
    <ClickableCard label={card.title} href={`/course/${card.id}`}>
      <VStack gap={3} data-testid="course-tile">
        <HStack justify="between" align="center">
          <HStack gap={2} align="center"><Badge variant="neutral" label={topicMark(card.topic)} /><Text type="supporting" color="secondary">{card.topic}</Text></HStack>
          <Badge variant="info" label={card.level} />
        </HStack>
        <Heading level={3}>{card.title}</Heading>
        <Text type="supporting" color="secondary">{card.modules} modules · {card.lessons} lessons · {card.hours} hours</Text>
        <HStack gap={1} wrap="wrap">
          <Badge variant="neutral" label="free" />
          {card.tags.map((tag) => <Badge key={tag} variant={tag === "new" ? "info" : tag === "hot" ? "pink" : "neutral"} label={tag} />)}
        </HStack>
        {progress && started ? <ProgressBar label={`${progress.done} of ${progress.total} lessons`} value={progress.percent} hasValueLabel /> : null}
        <Text weight="semibold" color="accent">{progress && started ? (next ? `Continue: ${next.title}` : "Completed ✓") : "Start course"} ↗</Text>
      </VStack>
    </ClickableCard>
  );
}
