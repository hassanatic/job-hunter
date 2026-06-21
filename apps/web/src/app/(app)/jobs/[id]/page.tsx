import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, FileText, ListChecks, TriangleAlert } from "lucide-react";
import { store } from "@/server/store";
import { timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/shared/status-badge";
import { GenerateDocsButton } from "@/components/jobs/generate-docs-button";
import { AutoApplyButton } from "@/components/jobs/auto-apply-button";
import { TemplatePicker } from "@/components/documents/template-picker";

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await store.getJob(id);
  if (!job) notFound();

  const req = job.parsedRequirements;
  const [allApps, docs] = await Promise.all([store.listApplications(), store.listDocuments(id)]);
  const app = allApps.find((a) => a.jobId === id);
  const cv = docs.find((d) => d.kind === "cv");
  const cover = docs.find((d) => d.kind === "cover_letter");
  const stretches = app?.claimsSnapshot.filter((c) => c.isStretch) ?? [];

  return (
    <div className="space-y-6">
      <Link href="/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Jobs
      </Link>

      <PageHeader
        title={job.title}
        description={`${job.company}${job.location ? ` · ${job.location}` : ""}`}
        actions={
          <div className="flex items-center gap-2">
            {app ? <StatusBadge status={app.status} /> : null}
            <Button asChild variant="outline" className="gap-1.5"><Link href={`/companies/${job.companyId}`}><Building2 className="size-4" />Company</Link></Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Requirements */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ListChecks className="size-4" /> Parsed requirements</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <Meta label="Seniority" value={req?.seniority ?? "—"} />
                <Meta label="Min years" value={req?.minYearsExperience != null ? `${req.minYearsExperience}+` : "—"} />
                <Meta label="Type" value={req?.employmentType?.replace("_", " ") ?? "—"} />
                <Meta label="Arrangement" value={req?.workArrangement ?? "—"} />
              </div>
              <Separator />
              <KeywordGroup title="Required skills" items={req?.requiredSkills ?? []} variant="default" />
              <KeywordGroup title="Preferred" items={req?.preferredSkills ?? []} variant="secondary" />
              <KeywordGroup title="ATS keywords" items={req?.atsKeywords ?? []} variant="outline" />
            </CardContent>
          </Card>

          {/* Documents */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2"><FileText className="size-4" /> Tailored documents</CardTitle>
              <div className="flex flex-wrap gap-2">
                <GenerateDocsButton jobId={id} />
                <AutoApplyButton jobId={id} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {!cv && !cover ? (
                <p className="text-sm text-muted-foreground">
                  No documents yet. Generate a CV and cover letter tailored to this posting&apos;s keywords.
                </p>
              ) : (
                <div className="space-y-4">
                  {cv && (
                    <div className="rounded-lg border border-border p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Tailored CV</span>
                        <Badge variant={cv.atsScore && cv.atsScore >= 80 ? "success" : "warning"}>ATS {cv.atsScore ?? "—"}/100</Badge>
                      </div>
                      {cv.resume?.summary && <p className="mt-2 text-sm text-muted-foreground">{cv.resume.summary}</p>}
                      {cv.resume?.skills?.length ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {cv.resume.skills.slice(0, 12).map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                        </div>
                      ) : null}
                      <div className="mt-4">
                        <TemplatePicker documentId={cv.id} current={cv.templateId} />
                      </div>
                      <div className="mt-3 flex items-center gap-4">
                        <a href={`/api/documents/${cv.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">Download PDF</a>
                        <a href={`/api/documents/${cv.id}/latex`} className="text-sm font-medium text-primary hover:underline">LaTeX (.tex)</a>
                        <Link href="/documents" className="text-sm text-muted-foreground hover:underline">Open in Documents →</Link>
                      </div>
                    </div>
                  )}
                  {cover && (
                    <div className="rounded-lg border border-border p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Cover letter</span>
                        <a href={`/api/documents/${cover.id}/pdf`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">Download PDF</a>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground line-clamp-4">{cover.coverLetterBody}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: fit + claims */}
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Fit score</CardTitle></CardHeader>
            <CardContent>
              <div className="text-4xl font-semibold text-primary">{job.fitScore ?? "—"}%</div>
              <Progress className="mt-3" value={job.fitScore ?? 0} />
              <p className="mt-3 text-xs text-muted-foreground">
                How well your real profile matches before tailoring. Tailoring lifts ATS keyword coverage further.
              </p>
            </CardContent>
          </Card>

          {app && app.timeline.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Application activity</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {[...app.timeline].reverse().slice(0, 6).map((e, i) => (
                  <div key={i} className="flex gap-2 text-xs">
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary/60" />
                    <div>
                      <div className="text-foreground">{e.message}</div>
                      <div className="text-muted-foreground">{timeAgo(e.at)}</div>
                    </div>
                  </div>
                ))}
                {app.status === "queued" && (
                  <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
                    Queued. Start the worker to process it. With auto-submit off it fills the form and stops here for your review.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {stretches.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-warning"><TriangleAlert className="size-4" /> Stretched claims</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs text-muted-foreground">Recorded in your claims ledger. Review before applying.</p>
                {stretches.map((c, i) => (
                  <div key={i} className="rounded-md bg-warning/10 p-2 text-xs">
                    <span className="font-medium capitalize">{c.type.replace("_", " ")}:</span> {c.baseline ?? "—"} → <span className="font-semibold">{c.value}</span>
                    {c.rationale ? <div className="mt-0.5 text-muted-foreground">{c.rationale}</div> : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-medium capitalize">{value}</div>
    </div>
  );
}

function KeywordGroup({ title, items, variant }: { title: string; items: string[]; variant: "default" | "secondary" | "outline" }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((s) => <Badge key={s} variant={variant}>{s}</Badge>)}
      </div>
    </div>
  );
}
