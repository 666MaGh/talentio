import DemoBoard from "@/components/demo/demo-board";
import PageHeader from "@/components/layout/page-header";
import { buildDemoStarts, loadDemoApplications } from "@/lib/demo-data";
import { getDemoTenant } from "@/lib/demo";
import { notFound } from "next/navigation";

export const metadata = {
  title: "Demo — Kanban",
};

/** Every application in the demo organisation on one Board, across listings. */
export default async function DemoKanbanPage() {
  const tenant = await getDemoTenant();
  if (!tenant) notFound();

  const applications = await loadDemoApplications(tenant.id);
  const starts = await buildDemoStarts(
    tenant.id,
    applications.map((a) => a.id),
  );

  return (
    <div className="min-h-[89vh] bg-background">
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          title="Kanban"
          description={`${applications.length} applications across all listings. Drag a card to move it.`}
        />
        <DemoBoard jobId="all" applications={applications} starts={starts} />
      </main>
    </div>
  );
}
