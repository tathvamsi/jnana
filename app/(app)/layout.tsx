import { AppShell } from "@/components/shell/app-shell";
import { loadCatalog, searchIndex } from "@/lib/learn/catalog";

const mark = (topic: string) => (topic === "JavaScript" ? "JS" : topic.slice(0, 2).toUpperCase());

export default function AppLayout({ children }: LayoutProps<"/">) {
  const { cards, plans } = loadCatalog();
  return (
    <AppShell
      courses={cards.flatMap((c) => (plans.has(c.id) ? [{ id: c.id, title: c.title, mark: mark(c.topic), plan: plans.get(c.id)! }] : []))}
      searchItems={searchIndex(cards, plans)}
    >
      {children}
    </AppShell>
  );
}
