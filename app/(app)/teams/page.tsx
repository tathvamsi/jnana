import { InfoCard, InfoGrid, PageFrame } from "@/components/learning/page-frame";

export const metadata = { title: "Teams · CodeScrim" };

const planned = [
  ["Shared classrooms", "One link for a class or a study group, so everyone starts from the same lesson."],
  ["Progress at a glance", "See which lessons and challenges a group has finished."],
  ["Your own syllabus", "Order existing scrims into a course that matches your term plan."],
] as const;

export default function TeamsPage() {
  return (
    <PageFrame eyebrow="TEAMS" title="Learning together" lead="Teams are not built yet. Everything on CodeScrim is free for one learner today, and group features come next.">
      <InfoGrid>
        {planned.map(([title, detail]) => <InfoCard key={title} badge="PLANNED" tone="info" title={title}>{detail}</InfoCard>)}
      </InfoGrid>
      <InfoCard title="Teaching a class?" href="/courses" cta="Browse courses">You can already send learners straight to a course. Their progress stays in their own browser.</InfoCard>
    </PageFrame>
  );
}
