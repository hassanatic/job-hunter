/**
 * Seed the production database with the demo user + profile so a fresh deploy
 * has something to look at. No-op (with guidance) when DATABASE_URL is unset.
 *
 * Run: pnpm --filter @job-hunter/web db:seed
 */
import { config } from "@/lib/config";
import { buildDemoState } from "@/server/store/demo-data";

async function main() {
  if (!config.hasDatabase) {
    console.log("⚠️  DATABASE_URL not set — nothing to seed. The app runs in demo mode with in-memory sample data.");
    return;
  }

  const { getDb, schema } = await import("./client");
  const db = getDb();
  const demo = buildDemoState();

  const [user] = await db
    .insert(schema.users)
    .values({ email: demo.profile.contact.email ?? "demo@job-hunter.app", fullName: demo.profile.contact.fullName })
    .onConflictDoNothing()
    .returning();

  if (user) {
    await db.insert(schema.masterProfiles).values({ userId: user.id, data: demo.profile });
    await db.insert(schema.preferences).values({
      userId: user.id,
      data: demo.preferences,
      stretchPolicy: demo.stretchPolicy,
    });
    console.log(`✅ Seeded user ${user.email} with master profile + preferences.`);
  } else {
    console.log("ℹ️  Demo user already exists — skipping.");
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
