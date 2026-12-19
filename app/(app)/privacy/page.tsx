import { Text } from "@astryxdesign/core/Text";
import { PageFrame, Prose } from "@/components/learning/page-frame";

export const metadata = { title: "Privacy · CodeScrim" };

export default function PrivacyPage() {
  return (
    <PageFrame eyebrow="PRIVACY" title="Your data stays with you" width={720}>
      <Prose>
        <Text>CodeScrim has no accounts. Your progress, XP, streak, edited code and answers to the optional questions are saved in this browser only, in local storage. They are never sent to a server.</Text>
        <Text>Clearing this site&apos;s data in your browser removes all of it.</Text>
        <Text>The code you run in a lesson runs in a sandboxed frame inside your browser and cannot reach the rest of the page.</Text>
      </Prose>
    </PageFrame>
  );
}
