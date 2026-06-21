import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, FileText, Users, Activity, ShieldCheck } from "lucide-react";
import { store } from "@/server/store";
import { timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContactStatusBadge, OutcomeBadge, StatusBadge } from "@/components/shared/status-badge";

export default async function CompanyHubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const company = await store.getCompany(id);
  if (!company) notFound();

  const [apps, jobs, contacts, ledger, allDocs] = await Promise.all([
    store.listApplicationsByCompany(id),
    store.listJobs(),
    store.listContactsByCompany(id),
    store.listClaimsByCompany(id),
    store.listDocuments(),
  ]);
  const docs = allDocs.filter((d) => apps.some((a) => a.cvDocumentId === d.id || a.coverLetterDocumentId === d.id));
  const timeline = apps
    .flatMap((a) => a.timeline.map((t) => ({ ...t, jobId: a.jobId })))
    .sort((x, y) => y.at.localeCompare(x.at));

  return (
    <div className="space-y-6">
      <Link href="/companies" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Companies
      </Link>

      <PageHeader
        title={company.name}
        description={company.website ?? "Company hub"}
        actions={<span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground"><Building2 className="size-5" /></span>}
      />

      <Tabs defaultValue="applications">
        <TabsList>
          <TabsTrigger value="applications">Applications</TabsTrigger>
          <TabsTrigger value="documents"><FileText className="mr-1 size-3.5" />Documents</TabsTrigger>
          <TabsTrigger value="contacts"><Users className="mr-1 size-3.5" />Contacts</TabsTrigger>
          <TabsTrigger value="claims"><ShieldCheck className="mr-1 size-3.5" />Claims</TabsTrigger>
          <TabsTrigger value="timeline"><Activity className="mr-1 size-3.5" />Timeline</TabsTrigger>
        </TabsList>

        <TabsContent value="applications" className="space-y-3">
          {apps.map((a) => {
            const job = jobs.find((j) => j.id === a.jobId);
            return (
              <Card key={a.id}>
                <CardContent className="flex items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/jobs/${a.jobId}`} className="truncate font-medium hover:underline">{job?.title ?? "Role"}</Link>
                    <div className="text-xs text-muted-foreground">Applied {timeAgo(a.appliedAt)} · via {a.channel.replace("_", " ")}</div>
                  </div>
                  <OutcomeBadge outcome={a.outcome} />
                  <StatusBadge status={a.status} />
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="documents" className="space-y-3">
          {docs.length === 0 ? <Empty text="No documents stored for this company yet." /> : docs.map((d) => (
            <Card key={d.id}>
              <CardContent className="flex items-center gap-3 py-4">
                <FileText className="size-4 text-muted-foreground" />
                <div className="flex-1">
                  <div className="text-sm font-medium capitalize">{d.kind.replace("_", " ")}</div>
                  <div className="text-xs text-muted-foreground">v{d.version} · {timeAgo(d.createdAt)}</div>
                </div>
                {d.kind === "cv" && <Badge variant={d.atsScore && d.atsScore >= 80 ? "success" : "warning"}>ATS {d.atsScore ?? "—"}</Badge>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="contacts" className="space-y-3">
          {contacts.length === 0 ? <Empty text="No contacts identified yet." /> : contacts.map((ct) => (
            <Card key={ct.id}>
              <CardContent className="flex items-center gap-3 py-4">
                <div className="flex-1">
                  <div className="text-sm font-medium">{ct.name}</div>
                  <div className="text-xs text-muted-foreground">{ct.role} · touched {timeAgo(ct.lastTouchedAt)}</div>
                </div>
                <ContactStatusBadge status={ct.status} />
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="claims" className="space-y-3">
          {ledger.length === 0 ? <Empty text="No claims recorded for this company." /> : ledger.map((l) => (
            <Card key={l.id}>
              <CardContent className="py-4 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant={l.claim.isStretch ? "warning" : "secondary"} className="capitalize">{l.claim.type.replace("_", " ")}</Badge>
                  <span>{l.claim.baseline ?? "—"} → <span className="font-semibold">{l.claim.value}</span></span>
                </div>
                {l.claim.rationale ? <p className="mt-1 text-xs text-muted-foreground">{l.claim.rationale}</p> : null}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="timeline" className="space-y-0">
          <Card>
            <CardContent className="py-4">
              <ol className="relative space-y-4 border-l border-border pl-5">
                {timeline.map((t, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[1.42rem] top-1 size-2.5 rounded-full bg-primary" />
                    <div className="text-sm">{t.message}</div>
                    <div className="text-xs text-muted-foreground">{timeAgo(t.at)}</div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-1 py-6 text-sm text-muted-foreground">{text}</p>;
}
