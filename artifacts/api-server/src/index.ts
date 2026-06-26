import app from "./app";
import { logger } from "./lib/logger";
import { db, buildingsTable } from "@workspace/db";
import { count } from "drizzle-orm";
import { startReminderScheduler } from "./lib/reminderScheduler";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function seedBuildings() {
  try {
    const [row] = await db.select({ cnt: count() }).from(buildingsTable);
    if ((row?.cnt ?? 0) > 0) return;
    await db.insert(buildingsTable).values([
      { name: "A", displayName: "ตึก A", status: "active" },
      { name: "B", displayName: "ตึก B", status: "active" },
      { name: "C", displayName: "ตึก C", status: "coming_soon" },
    ]);
    logger.info("Seeded default buildings A, B, C");
  } catch (err) {
    logger.error({ err }, "Failed to seed buildings");
  }
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
  // Seed default buildings in the background after server is up
  seedBuildings().catch((e) => logger.error({ err: e }, "Background seed failed"));
  startReminderScheduler();
});
