import Link from "next/link";
import { CalendarClock, Bell, NotebookPen } from "lucide-react";
import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";

export default async function InterviewsPage() {
  const interviews = await store.listInterviews();
  const now = new Date().toISOString();
  const upcoming = interviews.filter((i) => i.scheduledAt >= now);
  const past = interviews.filter((i) => i.scheduledAt < now);

  return (
    <div className="space-y-6">
      <PageHeader title="Interviews" description="Scheduled interviews with reminders. Calendar sync and alarms arrive in Phase 5." />

      {interviews.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No interviews scheduled" description="When an application reaches the interview stage, schedule it here." />
      ) : (
        <>
          <Section title="Upcoming" items={upcoming} />
          {past.length > 0 ? <Section title="Past" items={past} muted /> : null}
        </>
      )}
    </div>
  );
}

function Section({
  title,
  items,
  muted,
}: {
  title: string;
  items: Awaited<ReturnType<typeof store.listInterviews>>;
  muted?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      {items.map((iv) => {
        const when = new Date(iv.scheduledAt);
        return (
          <Card key={iv.id} className={muted ? "opacity-70" : ""}>
            <CardContent className="flex flex-wrap items-start gap-4 py-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-info/12 text-info">
                <div className="text-center leading-none">
                  <div className="text-[0.6rem] uppercase">{when.toLocaleString(undefined, { month: "short" })}</div>
                  <div className="text-lg font-semibold">{when.getDate()}</div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/companies`} className="font-medium hover:underline">{iv.title}</Link>
                <div className="text-sm text-muted-foreground">{iv.company}</div>
                <div className="mt-1 text-sm">
                  {when.toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}
                </div>
                {iv.prepNotes ? (
                  <div className="mt-2 flex items-start gap-1.5 rounded-md bg-muted/60 p-2 text-xs text-muted-foreground">
                    <NotebookPen className="mt-0.5 size-3.5 shrink-0" />{iv.prepNotes}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-col items-end gap-1">
                {iv.reminders.map((m) => (
                  <Badge key={m} variant="secondary" className="gap-1"><Bell className="size-3" />{m >= 60 ? `${m / 60}h` : `${m}m`} before</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
