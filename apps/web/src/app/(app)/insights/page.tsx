import { Sparkles, TrendingUp, Target } from "lucide-react";
import { getChannelInsights, getTrackInsights, getDashboardSummary } from "@/server/modules/insights";
import { store } from "@/server/store";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

export default async function InsightsPage() {
  const [channels, tracks, s, suggestions] = await Promise.all([
    getChannelInsights(),
    getTrackInsights(),
    getDashboardSummary(),
    store.listSuggestions(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Insights" description="What's actually getting replies — the learning loop turns this into suggested preferences." />

      <div className="grid gap-6 lg:grid-cols-2">
        <InsightCard title="By channel" icon={TrendingUp} rows={channels} subtitle="Positive-reply rate per application channel" />
        <InsightCard title="By track" icon={Target} rows={tracks} subtitle="Positive-reply rate per role track" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> Recommendations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {suggestions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No new recommendations. Keep applying — the system proposes changes as patterns emerge.</p>
          ) : (
            suggestions.map((sg) => (
              <div key={sg.label} className="flex items-start gap-3 rounded-lg border border-border p-3">
                <Badge variant="info" className="mt-0.5 capitalize">{sg.kind.replace("_", " ")}</Badge>
                <div>
                  <div className="text-sm font-medium">{sg.label}</div>
                  <div className="text-xs text-muted-foreground">{sg.rationale}</div>
                </div>
              </div>
            ))
          )}
          <p className="pt-1 text-xs text-muted-foreground">
            Based on {s.applied} applications · {s.positiveReplies} positive · {s.negativeReplies} negative.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function InsightCard({
  title,
  subtitle,
  icon: Icon,
  rows,
}: {
  title: string;
  subtitle: string;
  icon: typeof TrendingUp;
  rows: { key: string; total: number; positive: number; positiveRate: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Icon className="size-4" /> {title}</CardTitle>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((r) => (
          <div key={r.key}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium capitalize">{r.key.replaceAll("_", " ").replaceAll("-", " ")}</span>
              <span className="text-muted-foreground">{Math.round(r.positiveRate * 100)}% · {r.positive}/{r.total}</span>
            </div>
            <Progress value={r.positiveRate * 100} indicatorClassName="bg-success" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
