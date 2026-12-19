import { PageFrame } from "@/components/learning/page-frame";
import { CourseBrowser } from "@/components/learning/catalog-browser";
import { loadCatalog } from "@/lib/learn/catalog";

export const metadata = { title: "Courses · CodeScrim" };

export default function CoursesPage() {
  const { cards, plans } = loadCatalog();
  return (
    <PageFrame eyebrow="COURSES" title="Pick your next build" lead="Small, practical courses built around a project you can explain afterwards.">
      <CourseBrowser cards={cards} plans={Object.fromEntries(plans)} />
    </PageFrame>
  );
}
