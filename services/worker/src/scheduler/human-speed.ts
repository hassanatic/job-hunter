import { workerConfig } from "../config.js";

/**
 * Human-speed scheduler — used ONLY for LinkedIn actions (connection requests,
 * messages) to protect the account: per-account daily caps, randomized jitter
 * between actions, and a working-hours gate. Applying does NOT use this (it is
 * gated by Claude limits instead — see limit-aware.ts).
 */

export interface WorkingHours {
  timezone: string;
  startHour: number;
  endHour: number;
  daysOfWeek: number[]; // 0=Sun..6=Sat
}

export interface DailyCaps {
  linkedinConnections: number;
  linkedinMessages: number;
}

interface AccountUsage {
  date: string; // yyyy-mm-dd
  connections: number;
  messages: number;
  nextAllowedAt: number; // epoch ms
}

export class HumanSpeedScheduler {
  private usage = new Map<string, AccountUsage>();

  constructor(
    private readonly caps: DailyCaps,
    private readonly hours: WorkingHours,
  ) {}

  /** Is `now` inside the user's configured working window? */
  withinWorkingHours(now = new Date()): boolean {
    const day = now.getUTCDay(); // NOTE: real impl converts to hours.timezone
    const hour = now.getUTCHours();
    return this.hours.daysOfWeek.includes(day) && hour >= this.hours.startHour && hour < this.hours.endHour;
  }

  /** Random human-like delay (seconds) between actions. */
  private jitterMs(): number {
    const { minSeconds, maxSeconds } = workerConfig.jitter;
    return (minSeconds + Math.random() * (maxSeconds - minSeconds)) * 1000;
  }

  private today(now: Date): string {
    return now.toISOString().slice(0, 10);
  }

  private usageFor(accountId: string, now: Date): AccountUsage {
    const today = this.today(now);
    const u = this.usage.get(accountId);
    if (!u || u.date !== today) {
      const fresh: AccountUsage = { date: today, connections: 0, messages: 0, nextAllowedAt: 0 };
      this.usage.set(accountId, fresh);
      return fresh;
    }
    return u;
  }

  /**
   * Decide whether a LinkedIn action may run right now. Returns a verdict with
   * a reason and, when blocked, the time to retry.
   */
  canRun(accountId: string, kind: "connection" | "message", now = new Date()): {
    ok: boolean;
    reason?: string;
    retryAt?: number;
  } {
    if (!this.withinWorkingHours(now)) {
      return { ok: false, reason: "outside working hours", retryAt: this.nextWorkingStart(now) };
    }
    const u = this.usageFor(accountId, now);
    if (now.getTime() < u.nextAllowedAt) {
      return { ok: false, reason: "cooling down (jitter)", retryAt: u.nextAllowedAt };
    }
    const used = kind === "connection" ? u.connections : u.messages;
    const cap = kind === "connection" ? this.caps.linkedinConnections : this.caps.linkedinMessages;
    if (used >= cap) {
      return { ok: false, reason: `daily ${kind} cap (${cap}) reached`, retryAt: this.nextWorkingStart(now) };
    }
    return { ok: true };
  }

  /** Record a completed action and schedule the next jittered slot. */
  record(accountId: string, kind: "connection" | "message", now = new Date()): void {
    const u = this.usageFor(accountId, now);
    if (kind === "connection") u.connections += 1;
    else u.messages += 1;
    u.nextAllowedAt = now.getTime() + this.jitterMs();
  }

  private nextWorkingStart(now: Date): number {
    const d = new Date(now);
    d.setUTCMinutes(0, 0, 0);
    do {
      d.setUTCHours(d.getUTCHours() + 1);
    } while (!(this.hours.daysOfWeek.includes(d.getUTCDay()) && d.getUTCHours() >= this.hours.startHour && d.getUTCHours() < this.hours.endHour));
    return d.getTime();
  }
}
