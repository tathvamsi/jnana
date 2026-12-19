import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CourseGrid } from "@/components/learning/catalog-browser";
import { PageFrame } from "@/components/learning/page-frame";
import { loadCatalog, topicsOf } from "@/lib/learn/catalog";

export const metadata = { title: "Topics · CodeScrim" };

export default function TopicsPage() {
  const { cards, plans } = loadCatalog();
  const topics = topicsOf(cards);
  const plansById = Object.fromEntries(plans);
  return (
    <PageFrame eyebrow="TOPICS" title="Start from a subject" lead="Every course belongs to a topic. Pick the one you are curious about.">
      <HStack gap={2} wrap="wrap" as="nav" aria-label="Topics">
        {topics.map(({ topic, courses }) => (
          <Button key={topic} label={`${topic} ${courses.length}`} href={`#${topic.toLowerCase()}`} />
        ))}
      </HStack>
      {topics.map(({ topic, courses }) => (
        <VStack key={topic} gap={4} id={topic.toLowerCase()}>
          <HStack justify="between" align="end">
            <VStack gap={1}><Text type="label" color="accent">TOPIC</Text><Heading level={2}>{topic}</Heading></VStack>
            <Badge variant="neutral" label={`${courses.length} ${courses.length === 1 ? "course" : "courses"}`} />
          </HStack>
          <CourseGrid cards={courses} plans={plansById} />
        </VStack>
      ))}
      <Text color="secondary">More topics arrive as more courses are written. Each new course appears here on its own.</Text>
    </PageFrame>
  );
}
