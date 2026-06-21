import "server-only";
import type { ApplicationStatus, OutcomeSignal } from "@job-hunter/shared";
import { store } from "@/server/store";

/**
 * The learning loop (v1): transparent stats over applications + events. Computes
 * reply/positive rates per channel and per track so the UI can surface "what's
 * working" and the adaptive engine can propose preference changes. A model can
 * plug in behind this interface later.
 */

export interface ChannelInsight {
  key: string;
  total: number;
  positive: number;
  positiveRate: number; // 0–1
}

export interface DashboardSummary {
  applied: number;
  positiveReplies: number;
  negativeReplies: number;
  interviews: number;
  offers: number;
  inPipeline: number;
  replyRate: number; // 0–1 over applied
  statusCounts: Record<ApplicationStatus, number>;
}

const POSITIVE: OutcomeSignal[] = ["positive"];

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const apps = await store.listApplications();
  const statusCounts = apps.reduce(
    (acc, a) => {
      acc[a.status] = (acc[a.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<ApplicationStatus, number>,
  );

  const appliedStatuses = new Set<ApplicationStatus>(["applied", "viewed", "replied", "screen", "interview", "offer", "rejected"]);
  const applied = apps.filter((a) => appliedStatuses.has(a.status)).length;
  const positiveReplies = apps.filter((a) => a.outcome === "positive").length;
  const negativeReplies = apps.filter((a) => a.outcome === "negative").length;
  const interviews = apps.filter((a) => a.status === "interview").length;
  const offers = apps.filter((a) => a.status === "offer").length;
  const inPipeline = apps.filter((a) => !["rejected", "withdrawn"].includes(a.status)).length;
  const replied = apps.filter((a) => ["replied", "screen", "interview", "offer"].includes(a.status)).length;

  return {
    applied,
    positiveReplies,
    negativeReplies,
    interviews,
    offers,
    inPipeline,
    replyRate: applied ? replied / applied : 0,
    statusCounts,
  };
}

function groupInsight(features: Record<string, unknown>[], key: string): ChannelInsight[] {
  const map = new Map<string, { total: number; positive: number }>();
  for (const f of features) {
    const k = String(f[key] ?? "unknown");
    const entry = map.get(k) ?? { total: 0, positive: 0 };
    entry.total += 1;
    if (POSITIVE.includes(f.outcome as OutcomeSignal)) entry.positive += 1;
    map.set(k, entry);
  }
  return [...map.entries()]
    .map(([k, v]) => ({ key: k, total: v.total, positive: v.positive, positiveRate: v.total ? v.positive / v.total : 0 }))
    .sort((a, b) => b.positiveRate - a.positiveRate);
}

export async function getChannelInsights(): Promise<ChannelInsight[]> {
  const features = (await store.listEvents()).map((e) => e.features);
  return groupInsight(features, "channel");
}

export async function getTrackInsights(): Promise<ChannelInsight[]> {
  const features = (await store.listEvents()).map((e) => e.features);
  return groupInsight(features, "track");
}

/** 14-day applications-vs-replies trend for the dashboard chart. */
export async function getActivityTrend(days = 14): Promise<{ date: string; applied: number; replies: number }[]> {
  const apps = await store.listApplications();
  const out: { date: string; applied: number; replies: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(today.getTime() - i * 86_400_000);
    const label = day.toISOString().slice(0, 10);
    const applied = apps.filter((a) => a.appliedAt?.slice(0, 10) === label).length;
    const replies = apps.filter((a) =>
      a.timeline.some((t) => t.type === "replied" && t.at.slice(0, 10) === label),
    ).length;
    out.push({ date: label.slice(5), applied, replies });
  }
  return out;
}
