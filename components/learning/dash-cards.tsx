"use client";

import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CodePreview } from "@/components/jnana/code-preview";
import { TechMark, techStyle } from "@/components/jnana/tech-mark";
import { useNow } from "@/components/learning/use-now";
import { Icon, type IconName } from "@/components/shell/icons";
import type { ScrimCard } from "@/lib/learn/catalog";
import type { Entry } from "@/lib/learn/dashboard-items";
import { timeAgo } from "@/lib/learn/time-ago";
import { courseProgress, nextLesson, type Journey } from "@/lib/player/journey";
import styles from "./dash.module.css";
import jnana from "@/components/jnana/jnana.module.css";

type CourseEntry = Extract<Entry, { kind: "course" }>;

const Fact = ({ icon, children }: { icon: IconName; children: string }) => (
  <HStack gap={1.5} align="center" role="listitem" className={styles.fact}>
    <Icon name={icon} size={14} />
    <Text type="supporting" color="secondary">{children}</Text>
  </HStack>
);

/** A course: a thumbnail band in its technology's colour, the facts, the learner's progress, and a way straight back in. */
export function DashCourseCard({ entry, journey, testId = "dash-card" }: { entry: CourseEntry; journey: Journey; testId?: string }) {
  const { card, plan } = entry;
  const started = entry.status !== "new";
  const progress = courseProgress(plan, journey);
  const next = nextLesson(plan, journey);
  const playable = next && card.readyIds.includes(next.id);
  return (
    <div className={styles.lift}>
      <Card padding={0}>
        <VStack gap={0} className={styles.cardBody} as="article" data-testid={testId}>
          <div className={jnana.band} style={techStyle(card.topic)}>
            <div className={jnana.bandTop}>
              <TechMark topic={card.topic} />
              <HStack gap={1} wrap="wrap" justify="end">
                <Badge variant="green" label="FREE" />
                {card.tags.includes("new") && <Badge variant="info" label="NEW" />}
                {card.tags.includes("hot") && <Badge variant="orange" label="HOT" />}
              </HStack>
            </div>
            <Heading level={3} className={jnana.bandTitle}>
              <Link href={`/course/${card.id}`} color="primary" type="inherit" weight="semibold" className={styles.stretch}>{card.title}</Link>
            </Heading>
          </div>
          <VStack gap={3} padding={4}>
            <Text color="secondary" maxLines={3} className={styles.blurb}>{card.blurb}</Text>
            <HStack gap={4} align="center" wrap="wrap" aria-label="Course facts" role="list">
              <Fact icon="layers">{`${card.modules} modules`}</Fact>
              <Fact icon="signal">{card.level}</Fact>
              <Fact icon="clock">{`${card.hours} hours`}</Fact>
            </HStack>
            <VStack gap={1.5}>
              <ProgressBar label={`${card.title} progress`} isLabelHidden value={progress.percent} />
              {started ? <Text type="supporting" weight="semibold" color="accent">{progress.percent}% complete</Text> : <Text type="supporting" color="secondary">Not started</Text>}
            </VStack>
            <HStack gap={2} align="center" justify="between">
              {started && next ? (
                playable ? (
                  <Link href={`/lesson/${next.id}`} className={`${styles.chip} ${styles.raised}`} color="accent" hasUnderline={false}>
                    <Icon name="play" size={12} />
                    <span>Continue learning</span>
                    <span className={styles.chipLesson}>{next.title}</span>
                  </Link>
                ) : (
                  <Badge variant="neutral" label={`${next.title} · soon`} />
                )
              ) : started ? (
                <Text type="supporting" color="secondary">All lessons finished</Text>
              ) : (
                <span />
              )}
              <Avatar name="Jnana AI" size="sm" tooltip="Narrated by Jnana AI" />
            </HStack>
          </VStack>
        </VStack>
      </Card>
    </div>
  );
}

/** One lesson on its own: the finished code in a small editor, then who and when. */
export function DashScrimCard({ scrim, testId = "dash-card" }: { scrim: ScrimCard; testId?: string }) {
  const now = useNow();
  return (
    <div className={styles.lift}>
      <Card padding={0}>
        <VStack gap={0} as="article" className={styles.cardBody} data-testid={testId}>
          <CodePreview lines={scrim.code} href={`/lesson/${scrim.id}`} label={`Code preview for ${scrim.title}`} file={scrim.file} />
          <VStack gap={2} padding={4}>
            <HStack justify="between" align="start" gap={3}>
              <Heading level={3} className={styles.clamp}>
                <Link href={`/lesson/${scrim.id}`} color="primary" type="inherit" weight="semibold" className={styles.stretch}>{scrim.title}</Link>
              </Heading>
              <Badge variant="teal" label="PUBLIC" />
            </HStack>
            <HStack gap={2} align="center">
              <Avatar name={scrim.author} size="xsm" tooltip={false} />
              <Text type="supporting" weight="semibold">{scrim.author}</Text>
              <Text type="supporting" color="secondary">·</Text>
              <Text type="supporting" color="secondary">
                <time dateTime={scrim.updatedAt}>{now === null ? new Date(scrim.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : timeAgo(scrim.updatedAt, now)}</time>
              </Text>
            </HStack>
          </VStack>
        </VStack>
      </Card>
    </div>
  );
}
