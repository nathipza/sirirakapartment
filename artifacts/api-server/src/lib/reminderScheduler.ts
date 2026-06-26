import { db, rentReminderSchedulesTable, rentReminderSettingsTable, tenantsTable } from "@workspace/db";
import { eq, and, lte, isNull } from "drizzle-orm";
import { sendRentReminderEmail } from "./email";
import { logger } from "./logger";

const INTERVAL_MS = 60_000;

async function processDueSchedules(): Promise<void> {
  const now = new Date();

  const due = await db
    .select()
    .from(rentReminderSchedulesTable)
    .where(
      and(
        eq(rentReminderSchedulesTable.status, "pending"),
        lte(rentReminderSchedulesTable.scheduledAt, now)
      )
    );

  if (due.length === 0) return;

  logger.info({ count: due.length }, "Processing due reminder schedules");

  for (const schedule of due) {
    try {
      const tenant = await db
        .select({
          id: tenantsTable.id,
          prefix: tenantsTable.prefix,
          firstName: tenantsTable.firstName,
          lastName: tenantsTable.lastName,
          email: tenantsTable.email,
          paymentStatus: tenantsTable.paymentStatus,
        })
        .from(tenantsTable)
        .where(eq(tenantsTable.id, schedule.tenantId))
        .limit(1);

      const t = tenant[0];
      if (!t) {
        await db.update(rentReminderSchedulesTable)
          .set({ status: "failed", errorMessage: "Tenant not found", updatedAt: new Date() })
          .where(eq(rentReminderSchedulesTable.id, schedule.id));
        continue;
      }

      const setting = await db
        .select()
        .from(rentReminderSettingsTable)
        .where(eq(rentReminderSettingsTable.tenantId, schedule.tenantId))
        .limit(1);

      const s = setting[0];

      if (s?.excludedAt != null) {
        await db.update(rentReminderSchedulesTable)
          .set({ status: "cancelled", errorMessage: "Tenant excluded", updatedAt: new Date() })
          .where(eq(rentReminderSchedulesTable.id, schedule.id));
        continue;
      }

      const emailTo = s?.emailOverride ?? t.email;
      if (!emailTo) {
        await db.update(rentReminderSchedulesTable)
          .set({ status: "failed", errorMessage: "No email address", updatedAt: new Date() })
          .where(eq(rentReminderSchedulesTable.id, schedule.id));
        continue;
      }

      const tenantName = `${t.prefix}${t.firstName} ${t.lastName}`;

      await sendRentReminderEmail({
        toEmail: emailTo,
        tenantName,
        scheduledAt: schedule.scheduledAt instanceof Date ? schedule.scheduledAt : new Date(schedule.scheduledAt),
      });

      await db.update(rentReminderSchedulesTable)
        .set({ status: "sent", sentAt: new Date(), emailUsed: emailTo, updatedAt: new Date() })
        .where(eq(rentReminderSchedulesTable.id, schedule.id));

      logger.info({ scheduleId: schedule.id, tenantId: schedule.tenantId, email: emailTo }, "Reminder email sent");
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      logger.error({ err, scheduleId: schedule.id }, "Failed to send reminder email");
      await db.update(rentReminderSchedulesTable)
        .set({ status: "failed", errorMessage: errMsg, updatedAt: new Date() })
        .where(eq(rentReminderSchedulesTable.id, schedule.id))
        .catch((e) => logger.error({ err: e }, "Failed to update schedule status after error"));
    }
  }
}

export function startReminderScheduler(): void {
  logger.info("Rent reminder scheduler started (60s interval)");
  setInterval(() => {
    processDueSchedules().catch((err) =>
      logger.error({ err }, "Reminder scheduler tick failed")
    );
  }, INTERVAL_MS);
}
