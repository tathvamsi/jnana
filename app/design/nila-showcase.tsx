"use client";

import { useState } from "react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Switch } from "@astryxdesign/core/Switch";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { ThemeSwitcher } from "@/components/theme-switcher";

const SWATCHES = [
  ["Accent (mint)", "teal"],
  ["Secondary (sky)", "info"],
  ["Celebration (pink)", "pink"],
  ["Success", "success"],
  ["Warning", "warning"],
  ["Error", "error"],
] as const;

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={2}>{title}</Heading>
        <Text color="secondary">{note}</Text>
      </VStack>
      {children}
    </VStack>
  );
}

export function NilaShowcase() {
  const showToast = useToast();
  const [tab, setTab] = useState("overview");
  const [name, setName] = useState("");
  const [dialog, setDialog] = useState(false);
  const [reminders, setReminders] = useState(true);

  return (
    <AppShell contentPadding={6} variant="wash" banner={<Banner status="info" title="Nila is Jnana's theme: mint on ink in dark, mint on paper in light." />}>
      <Center>
      <VStack gap={10} maxWidth={1040} paddingBlock={6}>
        <HStack justify="between" align="center" wrap="wrap" gap={4}>
          <VStack gap={2}>
            <Badge variant="info" label="Design system" />
            <Heading level={1} type="display-2">Nila</Heading>
            <Text type="large" color="secondary">The look of Jnana, built only from Astryx components.</Text>
          </VStack>
          <ThemeSwitcher />
        </HStack>

        <Section title="Colour" note="Every pair here passes WCAG AA in light and dark. The tokens, not hex values, are what components use.">
          <Grid columns={{ minWidth: 150 }} gap={3}>
            {SWATCHES.map(([label, variant]) => (
              <Card key={label}>
                <VStack gap={2} align="start">
                  <Badge variant={variant} label={label} />
                  <Text type="supporting" color="secondary">Text, fills and borders follow the active mode.</Text>
                </VStack>
              </Card>
            ))}
          </Grid>
        </Section>

        <Section title="Buttons" note="Mint primary with ink text; secondary and ghost for quieter actions.">
          <HStack gap={3} wrap="wrap">
            <Button variant="primary" label="Continue learning" />
            <Button label="Save draft" />
            <Button variant="ghost" label="Skip for now" />
            <Button variant="destructive" label="Reset progress" />
            <Button variant="primary" label="Loading" isLoading />
            <Button label="Disabled" isDisabled />
          </HStack>
        </Section>

        <Section title="Inputs" note="Fields keep a 3:1 edge against the surface.">
          <Grid columns={{ minWidth: 260 }} gap={4}>
            <TextInput label="Your name" value={name} onChange={setName} placeholder="Asha" description="Shown beside your streak." />
            <TextInput label="Search lessons" type="search" startIcon="search" value="" placeholder="Search courses, lessons, topics..." />
            <TextInput label="Email" value="asha@" status={{ type: "error", message: "Add the rest of your email address." }} />
            <Switch label="Daily reminder" description="One nudge a day, never more." value={reminders} onChange={setReminders} />
          </Grid>
        </Section>

        <Section title="Tabs" note="Counts sit in the tab, as on the dashboard.">
          <VStack gap={3}>
            <TabList role="tablist" value={tab} onChange={setTab} hasDivider>
              <Tab value="overview" label="Recent" endContent={<Badge variant="neutral" label="3" />} />
              <Tab value="discover" label="Discover" endContent={<Badge variant="neutral" label="12" />} />
              <Tab value="started" label="Started" endContent={<Badge variant="neutral" label="2" />} />
              <Tab value="done" label="Completed" endContent={<Badge variant="neutral" label="0" />} />
            </TabList>
            <Text color="secondary">Selected: {tab}</Text>
          </VStack>
        </Section>

        <Section title="Cards and badges" note="A course card: title, status badges, progress and a clear next step.">
          <Grid columns={{ minWidth: 300 }} gap={4}>
            <Card>
              <VStack gap={3}>
                <HStack justify="between" align="start" gap={3}>
                  <Heading level={3}>Learn JavaScript</Heading>
                  <HStack gap={1}>
                    <Badge variant="green" label="FREE" />
                    <Badge variant="pink" label="NEW" />
                  </HStack>
                </HStack>
                <Text color="secondary" maxLines={3}>Variables, functions and the little wins between. Pause any lesson, edit the code and run it yourself.</Text>
                <ProgressBar label="Course progress" value={42} />
                <Button variant="primary" label="Continue learning" />
              </VStack>
            </Card>
            <Card variant="muted">
              <VStack gap={3}>
                <Heading level={3}>Status badges</Heading>
                <HStack gap={2} wrap="wrap">
                  <Badge variant="neutral" label="Beginner" />
                  <Badge variant="info" label="In progress" />
                  <Badge variant="success" label="Done" />
                  <Badge variant="warning" label="Needs review" />
                  <Badge variant="error" label="Failed" />
                  <Badge variant="pink" label="Level up" />
                </HStack>
              </VStack>
            </Card>
          </Grid>
        </Section>

        <Divider />

        <Section title="Overlays" note="Dialogs, toasts and menus use the same tokens, so they match the page in both modes.">
          <HStack gap={3} wrap="wrap">
            <Button label="Open dialog" onClick={() => setDialog(true)} />
            <Button label="Show toast" onClick={() => showToast({ body: "Saved to your learning path" })} />
            <Button label="Show error toast" onClick={() => showToast({ body: "Could not run your code", type: "error" })} />
            <DropdownMenu
              button={{ label: "More actions" }}
              items={[
                { label: "Resume lesson", onClick: () => showToast({ body: "Resuming" }) },
                { label: "Restart lesson", onClick: () => showToast({ body: "Restarted" }) },
                { type: "divider" },
                { label: "Reset progress", variant: "destructive" },
              ]}
            />
          </HStack>
        </Section>
      </VStack>
      </Center>

      <Dialog isOpen={dialog} onOpenChange={setDialog} width={440}>
        <DialogHeader title="Pause and try it yourself" />
        <VStack gap={4} padding={4}>
          <Text>Edit the code, run it, then resume. Your teacher&apos;s code comes back where it left off.</Text>
          <HStack justify="end" gap={2}>
            <Button label="Not now" onClick={() => setDialog(false)} />
            <Button variant="primary" label="Got it" onClick={() => setDialog(false)} />
          </HStack>
        </VStack>
      </Dialog>
    </AppShell>
  );
}
