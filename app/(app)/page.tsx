import { Suspense } from "react";
import { loadCatalog, loadScrims } from "@/lib/learn/catalog";
import { DashboardView } from "./dashboard/dashboard-view";
import { DashboardLoading } from "@/components/dashboard/loading";
import { DashboardRetry } from "@/components/dashboard/retry-card";

export const metadata = { title: "Home · CodeScrim" };

export default function HomePage() {
  try {
    const { cards, plans } = loadCatalog();
    const scrims = loadScrims();
    return <Suspense fallback={<DashboardLoading />}><DashboardView cards={cards} plans={Object.fromEntries(plans)} scrims={scrims} /></Suspense>;
  } catch {
    return <DashboardRetry />;
  }
}
