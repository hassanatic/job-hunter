import "server-only";
import type { z } from "zod";
import { completeText, type CompleteTextArgs } from "./provider";
import type { ResolvedAi } from "./resolve";

/**
 * Run a provider completion and validate the JSON output against a Zod schema.
 * Retries once with the validation error appended so the model self-corrects.
 * Callers always receive well-formed, typed data. LlmLimitError propagates
 * (schedulers handle pause/resume).
 */
export async function completeJSON<S extends z.ZodTypeAny>(
  schema: S,
  args: CompleteTextArgs,
  ai: ResolvedAi,
): Promise<z.infer<S>> {
  const system = `${args.system}\n\nRespond with ONLY a single valid JSON object — no prose, no markdown fences.`;

  let lastErr = "";
  let lastRaw = "";
  // Up to 3 tries — the subscription CLI occasionally returns empty/non-JSON.
  for (let attempt = 0; attempt < 3; attempt++) {
    const prompt =
      attempt === 0
        ? args.prompt
        : `${args.prompt}\n\nYour previous reply failed validation: ${lastErr}\nReturn corrected JSON only.`;
    const text = await completeText({ ...args, system, prompt }, ai);
    lastRaw = text;
    const parsed = safeJson(text);
    const result = schema.safeParse(parsed);
    if (result.success) return result.data;
    lastErr = result.error.message;
  }
  // Include a snippet of the raw model output so flaky CLI replies are diagnosable.
  const snippet = lastRaw.trim().slice(0, 200).replace(/\s+/g, " ") || "(empty)";
  throw new Error(`AI output failed schema validation: ${lastErr} · raw: "${snippet}"`);
}

/** Tolerant JSON extraction — strips accidental fences / surrounding prose. */
function safeJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    return null;
  }
}
