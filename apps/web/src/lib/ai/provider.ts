import "server-only";
import { config } from "@/lib/config";
import { LlmLimitError, parseResetTime } from "./errors";
import type { ResolvedAi } from "./resolve";

export interface CompleteTextArgs {
  system: string;
  prompt: string;
  tier?: "fast" | "smart" | "max";
  maxTokens?: number;
}

function modelForTier(tier: CompleteTextArgs["tier"]): string {
  if (tier === "fast") return config.ai.models.fast;
  if (tier === "max") return config.ai.models.max;
  return config.ai.models.smart;
}

/**
 * Low-level text completion using the AI credential resolved for this request
 * (per-user). Returns the model's raw text. Throws LlmLimitError on
 * rate/session/usage limits so schedulers can pause and resume.
 */
export async function completeText(args: CompleteTextArgs, ai: ResolvedAi): Promise<string> {
  const model = modelForTier(args.tier);
  if (ai.mode === "subscription") return subscriptionComplete(args, model, ai.oauthToken);
  if (ai.mode === "api") return apiComplete(args, model, ai.apiKey);
  throw new Error("No Claude credential configured for this user.");
}

/** Pay-per-token via the Anthropic SDK + the user's API key. */
async function apiComplete(args: CompleteTextArgs, model: string, apiKey: string): Promise<string> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });
  try {
    const res = await client.messages.create({
      model,
      max_tokens: args.maxTokens ?? 4096,
      system: args.system,
      messages: [{ role: "user", content: args.prompt }],
    });
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    const message = (err as { message?: string })?.message ?? String(err);
    if (status === 429) {
      throw new LlmLimitError(message, { provider: "api", resetAt: parseResetTime(message) });
    }
    throw err;
  }
}

/**
 * Drive the user's Claude subscription via the `claude` CLI in headless mode,
 * authenticated with their own OAuth token. NOTE: subscription auth is intended
 * for Claude Code/claude.ai; using it for an automated app is a ToS gray area.
 */
/** The `claude` CLI accepts family aliases reliably; full API ids can be rejected. */
function toCliModel(model: string): string {
  const m = model.toLowerCase();
  if (m.includes("opus")) return "opus";
  if (m.includes("sonnet")) return "sonnet";
  if (m.includes("haiku")) return "haiku";
  return model;
}

async function subscriptionComplete(args: CompleteTextArgs, model: string, oauthToken: string): Promise<string> {
  const { spawn } = await import("node:child_process");

  return new Promise<string>((resolve, reject) => {
    // Disable web/agentic tools — we want pure text→JSON transformation, not an
    // agent that tries to WebFetch a (login-walled) job URL and then asks for the
    // text. Keeps extraction deterministic and avoids "I can't access…" replies.
    const cliArgs = [
      "-p",
      "--output-format",
      "json",
      "--model",
      toCliModel(model),
      "--disallowedTools",
      "WebFetch,WebSearch,Bash,Read,Edit,Write",
      "--append-system-prompt",
      args.system,
    ];
    let child;
    try {
      child = spawn(config.ai.claudeBin, cliArgs, {
        env: { ...process.env, ...(oauthToken ? { CLAUDE_CODE_OAUTH_TOKEN: oauthToken } : {}) },
      });
    } catch (e) {
      return reject(new Error(`Couldn't start the '${config.ai.claudeBin}' CLI: ${e instanceof Error ? e.message : e}`));
    }

    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    // Hard timeout so a hung CLI (e.g. waiting on auth) can't block forever.
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(() =>
        reject(new Error(`claude CLI timed out after ${Math.round(config.ai.subscriptionTimeoutMs / 1000)}s. Is it installed, logged in, and is the token valid?`)),
      );
    }, config.ai.subscriptionTimeoutMs);

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (e: NodeJS.ErrnoException) => {
      const hint =
        e.code === "ENOENT"
          ? `'${config.ai.claudeBin}' CLI not found on the server's PATH. Start \`pnpm dev\` from a terminal where \`claude --version\` works, or set CLAUDE_BIN to its full path.`
          : e.message;
      finish(() => reject(new Error(hint)));
    });
    child.on("close", (code) => {
      const combined = `${stdout}\n${stderr}`;
      finish(() => {
        if (/limit|429|resets?/i.test(combined) && code !== 0) {
          return reject(new LlmLimitError(combined.trim(), { provider: "subscription", resetAt: parseResetTime(combined) }));
        }
        if (code !== 0) return reject(new Error(`claude CLI exited ${code}: ${(stderr || stdout).trim().slice(0, 400)}`));
        try {
          const parsed = JSON.parse(stdout);
          if (parsed.is_error || parsed.subtype === "error") {
            return reject(new Error(`claude CLI error: ${String(parsed.result ?? parsed.error ?? "unknown").slice(0, 400)}`));
          }
          resolve(typeof parsed.result === "string" ? parsed.result : stdout);
        } catch {
          resolve(stdout);
        }
      });
    });

    child.stdin.write(args.prompt);
    child.stdin.end();
  });
}
