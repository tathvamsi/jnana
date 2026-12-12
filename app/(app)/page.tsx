import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Suspense } from "react";
import { loadCatalog, loadScrims } from "@/lib/learn/catalog";
import { DashboardView } from "./dashboard/dashboard-view";

export const metadata = { title: "Home · Jnana" };

export default function HomePage() {
  const { cards, plans } = loadCatalog();
  const scrims = loadScrims();
  return (
    <Suspense fallback={<Skeleton height={320} aria-busy="true" />}>
      <DashboardView cards={cards} plans={Object.fromEntries(plans)} scrims={scrims} />
    </Suspense>
  );
}
