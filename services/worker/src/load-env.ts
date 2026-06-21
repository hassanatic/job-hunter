import { readFileSync, existsSync } from "node:fs";

/**
 * Minimal .env loader (no dep). Loaded first so config + browser read the right
 * values. Reads `.env` from the worker's cwd (services/worker when run via pnpm).
 */
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (m && process.env[m[1]!] === undefined) {
      process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "").trim();
    }
  }
}
