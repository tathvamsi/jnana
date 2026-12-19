import { InfoCard, InfoGrid, PageFrame } from "@/components/learning/page-frame";

export const metadata = { title: "Ask AI · CodeScrim" };

export default function AskPage() {
  return (
    <PageFrame eyebrow="ASK AI · BETA" title="Ask while you learn" lead="A teaching assistant for the lesson you are on is planned. It is not switched on yet, so there is nothing to type into.">
      <InfoGrid>
        <InfoCard badge="PLANNED" tone="info" title="Explain this line">Select code in a scrim and ask what it does.</InfoCard>
        <InfoCard badge="PLANNED" tone="info" title="Stuck on a challenge">Get a nudge that uses your own code, without the answer.</InfoCard>
        <InfoCard badge="TODAY" tone="teal" title="Use the hint button" href="/docs" cta="Read how challenges work">Every challenge already has a hint written for it.</InfoCard>
      </InfoGrid>
    </PageFrame>
  );
}
