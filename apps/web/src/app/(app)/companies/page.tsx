import Link from "next/link";
import { Building2, ExternalLink } from "lucide-react";
import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function CompaniesPage() {
  const [companies, apps, contacts] = await Promise.all([
    store.listCompanies(),
    store.listApplications(),
    store.listContacts(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Companies" description="Every company you've applied to — documents, contacts, and history in one hub." />
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {companies.map((c) => {
          const companyApps = apps.filter((a) => a.companyId === c.id);
          const companyContacts = contacts.filter((ct) => ct.companyId === c.id);
          const positive = companyApps.some((a) => a.outcome === "positive");
          return (
            <Link key={c.id} href={`/companies/${c.id}`}>
              <Card className="h-full transition-colors hover:border-primary/40">
                <CardContent className="pt-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                      <Building2 className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{c.name}</h3>
                      {c.website ? (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <ExternalLink className="size-3" />{c.website}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs">
                    <Badge variant="secondary">{companyApps.length} application{companyApps.length === 1 ? "" : "s"}</Badge>
                    <Badge variant="secondary">{companyContacts.length} contact{companyContacts.length === 1 ? "" : "s"}</Badge>
                    {positive ? <Badge variant="success">Positive reply</Badge> : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
