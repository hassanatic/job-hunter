import { Users, ShieldCheck } from "lucide-react";
import { store } from "@/server/store";
import { timeAgo } from "@/lib/utils";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ContactStatusBadge } from "@/components/shared/status-badge";

export default async function OutreachPage() {
  const [contacts, companies] = await Promise.all([store.listContacts(), store.listCompanies()]);
  const positive = contacts.filter((c) => c.status === "replied_positive").length;
  const connected = contacts.filter((c) => ["connected", "messaged", "replied_positive"].includes(c.status)).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Outreach" description="Relevant people at your target companies — drafted and sent at human speed." />

      <div className="flex items-center gap-3 rounded-lg border border-border bg-accent/40 p-3 text-sm">
        <ShieldCheck className="size-4 shrink-0 text-primary" />
        <span className="text-muted-foreground">
          Connection requests and messages are queued and sent at a human pace within your working hours, with conservative daily caps to protect your account.
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Contacts" value={contacts.length} />
        <Stat label="Connected" value={connected} />
        <Stat label="Positive replies" value={positive} />
      </div>

      <div className="space-y-2">
        {contacts.map((ct) => {
          const company = companies.find((c) => c.id === ct.companyId);
          return (
            <Card key={ct.id}>
              <CardContent className="flex items-center gap-3 py-3">
                <Avatar><AvatarFallback>{ct.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}</AvatarFallback></Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{ct.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{ct.role} · {company?.name} · {timeAgo(ct.lastTouchedAt)}</div>
                </div>
                <ContactStatusBadge status={ct.status} />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="size-4" />{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </Card>
  );
}
