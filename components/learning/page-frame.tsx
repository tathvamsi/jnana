import type { ReactNode } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Badge } from "@astryxdesign/core/Badge";
import { VStack } from "@astryxdesign/core/VStack";

/** The title block and width every learner page shares. */
export function PageFrame({ eyebrow, title, lead, children, width = 1080 }: { eyebrow?: string; title: string; lead?: string; children: ReactNode; width?: number }) {
  return (
    <Center>
      <VStack gap={8} maxWidth={width} width="100%" paddingBlock={4}>
        <VStack gap={2}>
          {eyebrow && <Text type="label" color="accent">{eyebrow}</Text>}
          <Heading level={1} type="display-3">{title}</Heading>
          {lead && <Text type="large" color="secondary" textWrap="pretty">{lead}</Text>}
        </VStack>
        {children}
      </VStack>
    </Center>
  );
}

type Tone = "neutral" | "info" | "success" | "pink" | "green" | "teal" | "orange";

/** A short card: optional badge, a heading, a paragraph and an optional link. */
export function InfoCard({ badge, tone = "neutral", title, children, href, cta, id }: { badge?: string; tone?: Tone; title: string; children: ReactNode; href?: string; cta?: string; id?: string }) {
  return (
    <Card>
      <VStack gap={2} align="start" id={id}>
        {badge && <Badge variant={tone} label={badge} />}
        <Heading level={3}>{title}</Heading>
        <Text color="secondary">{children}</Text>
        {href && cta && <Link href={href}>{cta} ↗</Link>}
      </VStack>
    </Card>
  );
}

export function InfoGrid({ children }: { children: ReactNode }) {
  return <Grid columns={{ minWidth: 300 }} gap={4}>{children}</Grid>;
}

export function Prose({ children }: { children: ReactNode }) {
  return <VStack gap={4}>{children}</VStack>;
}
