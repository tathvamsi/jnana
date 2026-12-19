import { InfoCard, InfoGrid, PageFrame } from "@/components/learning/page-frame";

export const metadata = { title: "Roadmap · CodeScrim" };

const items = [
  ["Now", "info", "Learn JavaScript", "The first course. Lessons are voiced and published one at a time."],
  ["Next", "teal", "Ask AI", "A teaching assistant inside the lesson player."],
  ["Next", "teal", "More topics", "Python, then web basics, written the same way."],
  ["Later", "neutral", "Teams", "Shared classrooms and group progress."],
  ["Later", "neutral", "Accounts", "Progress that follows you across devices. Today it stays in your browser."],
] as const;

export default function RoadmapPage() {
  return (
    <PageFrame eyebrow="ROADMAP" title="What is planned" lead="Plans change. Nothing marked Next or Later is promised for a date.">
      <InfoGrid>
        {items.map(([when, tone, title, detail]) => <InfoCard key={title} badge={when.toUpperCase()} tone={tone} title={title}>{detail}</InfoCard>)}
      </InfoGrid>
    </PageFrame>
  );
}
