/** Human-like timing helpers for LinkedIn flows (reduce automation fingerprint). */

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Random delay within [min, max] ms. */
export function jitter(minMs: number, maxMs: number): Promise<void> {
  return sleep(minMs + Math.random() * (maxMs - minMs));
}

/**
 * Type text into a Playwright locator one character at a time with variable
 * keystroke latency, like a person. `locator` is typed loosely to avoid a hard
 * dependency on Playwright types here.
 */
export async function humanType(
  locator: { type: (text: string, opts?: { delay?: number }) => Promise<void>; press?: (k: string) => Promise<void> },
  text: string,
): Promise<void> {
  for (const ch of text) {
    await locator.type(ch, { delay: 40 + Math.random() * 120 });
  }
}
