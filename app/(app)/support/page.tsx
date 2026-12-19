import { InfoCard, InfoGrid, PageFrame } from "@/components/learning/page-frame";

export const metadata = { title: "Pricing and support · CodeScrim" };

export default function SupportPage() {
  return (
    <PageFrame eyebrow="PRICING & SUPPORT" title="Free, and staying free" lead="CodeScrim is open source. Every lesson, challenge and course is free to use, with no account needed.">
      <InfoGrid>
        <InfoCard badge="FREE" tone="green" title="₹0 · all courses">Lessons, challenges, and progress tracking are included for everyone.</InfoCard>
        <InfoCard badge="YOUR DATA" tone="info" title="Stays in your browser">Progress, XP and your edited code are saved on this device. Clearing site data clears them.</InfoCard>
        <InfoCard id="community" badge="COMMUNITY" tone="pink" title="Not open yet">There is no community space to join yet. When one opens, the link will be here and in the sidebar.</InfoCard>
        <InfoCard badge="HELP" tone="teal" title="Stuck on a lesson?" href="/docs" cta="Read the docs">Pause, edit the code and run it. The hint button on each challenge nudges without giving the answer away.</InfoCard>
      </InfoGrid>
    </PageFrame>
  );
}
