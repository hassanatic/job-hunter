import { workerConfig } from "../config.js";

/**
 * Limit-aware scheduler — used for JOB APPLYING. Applying is gated by Claude
 * token/session limits (the expensive step is tailoring documents), NOT by
 * human-speed pacing. It runs tasks back-to-back as fast as the LLM allows; on a
 * limit error it pauses the whole apply pipeline until the reported reset time
 * (or a default cooldown) and auto-resumes.
 */

/** Mirrors the web app's LlmLimitError shape (worker stays decoupled). */
export interface LimitInfo {
  resetAt?: Date;
  message: string;
}

export function isLimitError(err: unknown): err is { name: string; resetAt?: Date; message: string } {
  return Boolean(err) && (err as { name?: string }).name === "LlmLimitError";
}

export class LimitAwareScheduler {
  /** Epoch ms before which the apply pipeline is paused; 0 = running. */
  private pausedUntil = 0;
  private lastReason = "";

  /** True if applying is currently allowed. */
  canRun(now = new Date()): { ok: boolean; reason?: string; retryAt?: number } {
    if (now.getTime() < this.pausedUntil) {
      return { ok: false, reason: this.lastReason, retryAt: this.pausedUntil };
    }
    return { ok: true };
  }

  /** Pause the pipeline after a limit hit; computes resume time. */
  registerLimit(info: LimitInfo, now = new Date()): number {
    const resumeAt = info.resetAt?.getTime() ?? now.getTime() + workerConfig.jitter.minSeconds * 0 + cooldownMs();
    this.pausedUntil = resumeAt;
    this.lastReason = `Claude limit hit — paused until ${new Date(resumeAt).toISOString()}`;
    return resumeAt;
  }

  status(): { paused: boolean; resumeAt?: string; reason?: string } {
    const paused = Date.now() < this.pausedUntil;
    return paused ? { paused, resumeAt: new Date(this.pausedUntil).toISOString(), reason: this.lastReason } : { paused };
  }
}

function cooldownMs(): number {
  const minutes = Number(process.env.AI_LIMIT_COOLDOWN_MIN ?? 60);
  return minutes * 60_000;
}
