/**
 * Raised when the LLM provider reports a rate/session/usage limit. Carries an
 * optional reset time so the apply scheduler can pause and auto-resume exactly
 * when the limit clears (key for subscription-mode session windows).
 */
export class LlmLimitError extends Error {
  readonly resetAt?: Date;
  readonly provider: string;

  constructor(message: string, opts: { resetAt?: Date; provider: string }) {
    super(message);
    this.name = "LlmLimitError";
    this.resetAt = opts.resetAt;
    this.provider = opts.provider;
  }
}

/**
 * Best-effort parse of a reset time from a provider message such as
 * "resets 3:45pm", "resets Mon 12:00am", or an ISO timestamp. Returns undefined
 * when nothing parseable is found (caller falls back to a default cooldown).
 */
export function parseResetTime(message: string, now = new Date()): Date | undefined {
  // ISO timestamp anywhere in the message.
  const iso = message.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  if (iso) {
    const d = new Date(iso[0]);
    if (!Number.isNaN(d.getTime())) return d;
  }

  // "resets 3:45pm" / "resets 3pm" (today, or tomorrow if already past).
  const clock = message.match(/resets?\s+(?:[A-Za-z]{3}\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]m)?/i);
  if (clock) {
    let hour = Number(clock[1]);
    const minute = clock[2] ? Number(clock[2]) : 0;
    const mer = clock[3]?.toLowerCase();
    if (mer === "pm" && hour < 12) hour += 12;
    if (mer === "am" && hour === 12) hour = 0;
    const d = new Date(now);
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    return d;
  }
  return undefined;
}
