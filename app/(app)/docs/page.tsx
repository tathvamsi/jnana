import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { InfoCard, InfoGrid, PageFrame } from "@/components/learning/page-frame";
import { SHORTCUTS } from "@/lib/player/keys";

export const metadata = { title: "Docs · CodeScrim" };

export default function DocsPage() {
  return (
    <PageFrame eyebrow="DOCS" title="How CodeScrim works" lead="A short guide to scrims, challenges and where your progress lives.">
      <InfoGrid>
        <InfoCard title="What is a scrim?">A lesson that replays a real coding session: narration plus every keystroke, in a real editor. Pause at any moment and the editor becomes yours.</InfoCard>
        <InfoCard title="Pause, edit, resume">Edit and run the code while paused. When you press play again, the teacher&apos;s code is restored. Your version is saved and can be shown again from the file sidebar.</InfoCard>
        <InfoCard title="Challenges">A challenge pauses the lesson. Use Check my code to run the tests, and Show hint if you want a nudge. Passing earns XP once.</InfoCard>
        <InfoCard title="Where progress lives">In this browser only. Finished lessons, XP, streak and your own code never leave your device.</InfoCard>
        <InfoCard id="new-scrim" title="Making a new scrim">Scrims are made in the Studio, an AI-assisted authoring app that runs next to CodeScrim. Describe the lesson, review the draft, and publish it. It is a tool for the people running CodeScrim, not part of the learner site.</InfoCard>
        <InfoCard title="Who writes the lessons?">Lessons are written by AI from a reviewed plan, voiced by open-source text to speech, and checked by running every challenge before they are published.</InfoCard>
      </InfoGrid>
      <VStack gap={4} id="keys">
        <VStack gap={1}><Text type="label" color="accent">PLAYER</Text><Heading level={2}>Keyboard shortcuts</Heading></VStack>
        <VStack gap={3} as="dl">
          {SHORTCUTS.map((s) => (
            <HStack key={s.does} gap={4} align="center">
              <HStack as="dt" gap={1} width={160}>{s.keys.map((k) => <Kbd key={k} keys={k} />)}</HStack>
              <Text as="span">{s.does}</Text>
            </HStack>
          ))}
        </VStack>
      </VStack>
    </PageFrame>
  );
}
