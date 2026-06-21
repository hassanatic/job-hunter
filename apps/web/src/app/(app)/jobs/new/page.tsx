import { PageHeader } from "@/components/layout/page-header";
import { AddJobForm } from "@/components/jobs/add-job-form";

export default function NewJobPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Add a job" description="Paste a posting — the AI extracts requirements, ATS keywords, and scores your fit." />
      <AddJobForm />
    </div>
  );
}
