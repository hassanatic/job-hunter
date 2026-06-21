import Link from "next/link";
import {
  Send,
  ThumbsUp,
  CalendarCheck,
  Trophy,
  Building2,
  ArrowRight,
  Clock,
  Sparkles,
} from "lucide-react";
import { store } from "@/server/store";
import { getActivityTrend, getChannelInsights, getDashboardSummary } from "@/server/modules/insights";
import { pct, timeAgo } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StatCard } from "@/components/shared/stat-card";
import { OutcomeBadge, StatusBadge } from "@/components/shared/status-badge";
import { ActivityChart } from "@/components/dashboard/activity-chart";

export default async function DashboardPage() {
  const [s, trend, channels, apps, jobs, interviewsAll, suggestions, companies] = await Promise.all([
    getDashboardSummary(),
    getActivityTrend(),
    getChannelInsights(),
    store.listApplications(),
    store.listJobs(),
    store.listInterviews(),
    store.listSuggestions(),
    store.listCompanies(),
  ]);
  const interviews = interviewsAll.filter((i) => i.scheduledAt > new Date().toISOString());
  const recent = apps.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Applied" value={s.applied} icon={Send} hint={`${s.inPipeline} in pipeline`} />
        <StatCard label="Positive" value={s.positiveReplies} icon={ThumbsUp} tone="success" hint={`${pct(s.replyRate * s.applied, s.applied)}% reply rate`} />
        <StatCard label="Interviews" value={s.interviews} icon={CalendarCheck} tone="info" />
        <StatCard label="Offers" value={s.offers} icon={Trophy} tone="warning" />
        <StatCard label="Companies" value={companies.length} icon={Building2} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Activity chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Activity</CardTitle>
              <p className="text-sm text-muted-foreground">Applications and replies, last 14 days</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary" />Applied</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-success" />Replies</span>
            </div>
          </CardHeader>
          <CardContent>
            <ActivityChart data={trend} />
          </CardContent>
        </Card>

        {/* Upcoming interviews */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Upcoming interviews</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link href="/interviews">All</Link></Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {interviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No interviews scheduled.</p>
            ) : (
              interviews.map((iv) => (
                <div key={iv.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <span className="mt-0.5 grid size-8 place-items-center rounded-md bg-info/12 text-info">
                    <CalendarCheck className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{iv.title}</div>
                    <div className="text-xs text-muted-foreground">{iv.company}</div>
                    <div className="mt-1 flex items-center gap-1 text-xs text-info">
                      <Clock className="size-3" />
                      {new Date(iv.scheduledAt).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent applications */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent applications</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link href="/applications">View board <ArrowRight className="size-3.5" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recent.map((a) => {
              const job = jobs.find((j) => j.id === a.jobId);
              return (
                <div key={a.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{job?.title ?? "Role"}</div>
                    <div className="text-xs text-muted-foreground">{job?.company} · {timeAgo(a.lastActivityAt)}</div>
                  </div>
                  <OutcomeBadge outcome={a.outcome} />
                  <StatusBadge status={a.status} />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Insights + suggestions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> What's working</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {channels.map((c) => (
                <div key={c.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium capitalize">{c.key.replaceAll("_", " ")}</span>
                    <span className="text-muted-foreground">{Math.round(c.positiveRate * 100)}% positive</span>
                  </div>
                  <Progress value={c.positiveRate * 100} indicatorClassName="bg-success" />
                </div>
              ))}
            </div>
            {suggestions.length > 0 && (
              <div className="rounded-lg bg-accent/60 p-3">
                <div className="text-xs font-semibold text-accent-foreground">Suggested for you</div>
                <p className="mt-1 text-xs text-muted-foreground">{suggestions[0]!.label} — {suggestions[0]!.rationale}</p>
                <Button asChild size="sm" variant="outline" className="mt-2"><Link href="/preferences">Review</Link></Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
