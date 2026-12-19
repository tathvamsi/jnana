import { PageFrame } from "@/components/learning/page-frame";
import { PathBrowser } from "@/components/learning/catalog-browser";
import { loadCatalog, pathCards } from "@/lib/learn/catalog";

export const metadata = { title: "Career paths · CodeScrim" };

export default function PathsPage() {
  const { curriculum } = loadCatalog();
  return (
    <PageFrame eyebrow="CAREER PATHS" title="Choose a direction" lead="A path gives your practice a place to go. Pick one idea and keep building.">
      <PathBrowser paths={pathCards(curriculum.paths)} />
    </PageFrame>
  );
}
