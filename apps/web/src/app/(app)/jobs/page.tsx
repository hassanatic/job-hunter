import Link from "next/link";
import { Briefcase, Plus, MapPin } from "lucide-react";
import { store } from "@/server/store";
import { timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { DiscoverJobsButton } from "@/components/jobs/discover-jobs-button";

export default async function JobsPage() {
  const [jobs, apps] = await Promise.all([store.listJobs(), store.listApplications()]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Discover matches from LinkedIn, or add a posting manually — the AI parses requirements and scores your fit."
        actions={
          <div className="flex items-center gap-2">
            <DiscoverJobsButton />
            <Button asChild className="gap-1.5"><Link href="/jobs/new"><Plus className="size-4" />Add job</Link></Button>
          </div>
        }
      />

      {jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No jobs yet"
          description="Paste a job description to extract its requirements and tailor your CV."
          action={<Button asChild><Link href="/jobs/new">Add your first job</Link></Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {jobs.map((job) => {
            const hasApp = apps.some((a) => a.jobId === job.id);
            return (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <Card className="h-full transition-colors hover:border-primary/40">
                  <CardContent className="pt-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{job.title}</h3>
                        <p className="text-sm text-muted-foreground">{job.company}</p>
                      </div>
                      <div className="text-right">
                        <div className={`text-lg font-semibold ${job.parsedRequirements?.analyzed ? "text-primary" : "text-muted-foreground"}`}>
                          {job.fitScore ?? "—"}%
                        </div>
                        <div className="text-[0.65rem] uppercase tracking-wide text-muted-foreground">
                          {job.parsedRequirements?.analyzed ? "fit" : "fit · preliminary"}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2">
                      <Progress value={job.fitScore ?? 0} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {job.parsedRequirements?.requiredSkills.slice(0, 4).map((s) => (
                        <Badge key={s} variant="secondary">{s}</Badge>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" />
                        {job.location ?? job.workArrangement ?? "—"}
                      </span>
                      <span>{hasApp ? "In pipeline" : "Added"} · {timeAgo(job.createdAt)}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
