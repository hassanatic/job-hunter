import Link from "next/link";
import { Plus } from "lucide-react";
import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { KanbanBoard, type BoardCard } from "@/components/applications/kanban-board";

export default async function ApplicationsPage() {
  const [apps, jobs, docs] = await Promise.all([
    store.listApplications(),
    store.listJobs(),
    store.listDocuments(),
  ]);

  const cards: BoardCard[] = apps.map((a) => {
    const job = jobs.find((j) => j.id === a.jobId);
    const cv = docs.find((d) => d.id === a.cvDocumentId);
    return {
      id: a.id,
      title: job?.title ?? "Role",
      company: job?.company ?? "—",
      status: a.status,
      outcome: a.outcome,
      lastActivityAt: a.lastActivityAt,
      atsScore: cv?.atsScore,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Drag cards across the pipeline. Every move is tracked and feeds the learning loop."
        actions={<Button asChild className="gap-1.5"><Link href="/jobs/new"><Plus className="size-4" />Add job</Link></Button>}
      />
      <KanbanBoard initialCards={cards} />
    </div>
  );
}
