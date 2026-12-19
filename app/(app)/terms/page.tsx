import { Text } from "@astryxdesign/core/Text";
import { PageFrame, Prose } from "@/components/learning/page-frame";

export const metadata = { title: "Terms · CodeScrim" };

export default function TermsPage() {
  return (
    <PageFrame eyebrow="TERMS" title="Plain terms" width={720}>
      <Prose>
        <Text>CodeScrim is free and open source. You can use the lessons to learn, and the code to build your own.</Text>
        <Text>Lessons are written by AI and checked by running their challenges, but they can still contain mistakes. If something is wrong, trust the documentation of the language first.</Text>
        <Text>The service is provided as it is, with no promise that it stays available.</Text>
      </Prose>
    </PageFrame>
  );
}
