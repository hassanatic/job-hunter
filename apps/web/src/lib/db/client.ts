import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { config } from "@/lib/config";
import * as schema from "./schema";

/**
 * Lazily-created Drizzle client. Only instantiated when DATABASE_URL is set;
 * in demo mode the app uses the in-memory store instead, so importing this
 * module never forces a DB connection.
 */
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!config.hasDatabase) {
    throw new Error("getDb() called without DATABASE_URL — app is in demo mode.");
  }
  if (!db) {
    const sql = postgres(config.databaseUrl, { prepare: false, max: 5 });
    db = drizzle(sql, { schema });
  }
  return db;
}

export { schema };
