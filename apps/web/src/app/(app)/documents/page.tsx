import Link from "next/link";
import { FileText, FileSignature, Download } from "lucide-react";
import { store } from "@/server/store";
import { timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default async function DocumentsPage() {
  const [docs, jobs] = await Promise.all([store.listDocuments(), store.listJobs()]);

  return (
    <div className="space-y-6">
      <PageHeader title="Documents" description="Every tailored CV and cover letter, saved against the company you applied to." />

      {docs.length === 0 ? (
        <EmptyState icon={FileText} title="No documents yet" description="Generate a tailored CV from any job to see it here." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {docs.map((d) => {
            const job = jobs.find((j) => j.id === d.jobId);
            const isCv = d.kind === "cv";
            return (
              <Card key={d.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                      {isCv ? <FileText className="size-5" /> : <FileSignature className="size-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium capitalize">{d.kind.replace("_", " ")}</h3>
                        {isCv && <Badge variant={d.atsScore && d.atsScore >= 80 ? "success" : "warning"}>ATS {d.atsScore ?? "—"}</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {job ? <Link href={`/jobs/${job.id}`} className="hover:underline">{job.title} · {job.company}</Link> : "—"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">v{d.version} · {timeAgo(d.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button asChild variant="ghost" size="icon" aria-label="Download PDF" title="Download PDF">
                        <a href={`/api/documents/${d.id}/pdf`} target="_blank" rel="noopener noreferrer"><Download className="size-4" /></a>
                      </Button>
                      {isCv && (
                        <Button asChild variant="ghost" size="sm" className="text-xs" title="Download LaTeX source">
                          <a href={`/api/documents/${d.id}/latex`}>.tex</a>
                        </Button>
                      )}
                    </div>
                  </div>
                  {isCv && d.resume?.summary ? (
                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{d.resume.summary}</p>
                  ) : null}
                  {!isCv && d.coverLetterBody ? (
                    <p className="mt-3 line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{d.coverLetterBody}</p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
