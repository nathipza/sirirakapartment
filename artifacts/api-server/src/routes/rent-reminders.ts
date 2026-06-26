import { Router, type IRouter } from "express";
import { db, tenantsTable, rentReminderSettingsTable, rentReminderSchedulesTable } from "@workspace/db";
import { eq, and, isNull, isNotNull, lte, inArray } from "drizzle-orm";
import { UpsertReminderSettingsBody, CreateReminderSchedulesBody, UpdateReminderScheduleBody } from "@workspace/api-zod";
import { sendRentReminderEmail } from "../lib/email";
import { logger } from "../lib/logger";

const router: IRouter = Router();

async function buildReminderTenantRow(
  tenant: { id: number; prefix: string; firstName: string; lastName: string; email: string | null; phone: string | null; building: string | null; roomNumber: string | null; moveInDate: string | null },
  setting: { emailOverride: string | null; excludedAt: Date | null } | null
) {
  return {
    id: tenant.id,
    prefix: tenant.prefix,
    firstName: tenant.firstName,
    lastName: tenant.lastName,
    email: tenant.email ?? "",
    phone: tenant.phone ?? "",
    building: tenant.building ?? "",
    roomNumber: tenant.roomNumber ?? "",
    moveInDate: tenant.moveInDate ?? null,
    emailOverride: setting?.emailOverride ?? null,
    excluded: setting?.excludedAt != null,
  };
}

router.get("/rent-reminders/tenants", async (req, res): Promise<void> => {
  try {
    const tenants = await db
      .select()
      .from(tenantsTable)
      .where(and(eq(tenantsTable.paymentStatus, "confirmed"), isNotNull(tenantsTable.email)));

    const settings = await db
      .select()
      .from(rentReminderSettingsTable)
      .where(inArray(rentReminderSettingsTable.tenantId, tenants.map((t) => t.id)));

    const settingsMap = new Map(settings.map((s) => [s.tenantId, s]));

    const result = await Promise.all(
      tenants.map((t) => buildReminderTenantRow(t, settingsMap.get(t.id) ?? null))
    );

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error listing reminder tenants");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/rent-reminders/settings/:tenantId", async (req, res): Promise<void> => {
  const tenantId = parseInt(req.params["tenantId"] ?? "", 10);
  if (isNaN(tenantId)) { res.status(400).json({ error: "Invalid tenantId" }); return; }

  const parsed = UpsertReminderSettingsBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  try {
    const tenant = await db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId)).limit(1);
    if (!tenant[0]) { res.status(404).json({ error: "Tenant not found" }); return; }

    await db
      .insert(rentReminderSettingsTable)
      .values({ tenantId, emailOverride: parsed.data.emailOverride ?? null, excludedAt: null })
      .onConflictDoUpdate({
        target: rentReminderSettingsTable.tenantId,
        set: {
          emailOverride: parsed.data.emailOverride ?? null,
          excludedAt: null,
          updatedAt: new Date(),
        },
      });

    const setting = await db.select().from(rentReminderSettingsTable).where(eq(rentReminderSettingsTable.tenantId, tenantId)).limit(1);
    const row = await buildReminderTenantRow(tenant[0]!, setting[0] ?? null);
    res.json(row);
  } catch (err) {
    req.log.error({ err }, "Error upserting reminder settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/rent-reminders/settings/:tenantId", async (req, res): Promise<void> => {
  const tenantId = parseInt(req.params["tenantId"] ?? "", 10);
  if (isNaN(tenantId)) { res.status(400).json({ error: "Invalid tenantId" }); return; }

  try {
    await db
      .insert(rentReminderSettingsTable)
      .values({ tenantId, emailOverride: null, excludedAt: new Date() })
      .onConflictDoUpdate({
        target: rentReminderSettingsTable.tenantId,
        set: { excludedAt: new Date(), updatedAt: new Date() },
      });

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error excluding tenant from reminders");
    res.status(500).json({ error: "Internal server error" });
  }
});

async function buildScheduleRow(
  schedule: typeof rentReminderSchedulesTable.$inferSelect,
  tenant: { prefix: string; firstName: string; lastName: string; building: string | null; roomNumber: string | null } | null
) {
  return {
    id: schedule.id,
    tenantId: schedule.tenantId,
    tenantName: tenant ? `${tenant.prefix}${tenant.firstName} ${tenant.lastName}` : `#${schedule.tenantId}`,
    building: tenant?.building ?? "",
    roomNumber: tenant?.roomNumber ?? "",
    scheduledAt: schedule.scheduledAt instanceof Date ? schedule.scheduledAt.toISOString() : String(schedule.scheduledAt),
    status: schedule.status,
    sentAt: schedule.sentAt instanceof Date ? schedule.sentAt.toISOString() : schedule.sentAt ?? null,
    errorMessage: schedule.errorMessage ?? null,
    emailUsed: schedule.emailUsed ?? null,
    createdAt: schedule.createdAt instanceof Date ? schedule.createdAt.toISOString() : String(schedule.createdAt),
  };
}

router.get("/rent-reminders/schedules", async (req, res): Promise<void> => {
  try {
    const schedules = await db.select().from(rentReminderSchedulesTable).orderBy(rentReminderSchedulesTable.scheduledAt);
    if (schedules.length === 0) { res.json([]); return; }

    const tenantIds = [...new Set(schedules.map((s) => s.tenantId))];
    const tenants = await db.select({ id: tenantsTable.id, prefix: tenantsTable.prefix, firstName: tenantsTable.firstName, lastName: tenantsTable.lastName, building: tenantsTable.building, roomNumber: tenantsTable.roomNumber })
      .from(tenantsTable)
      .where(inArray(tenantsTable.id, tenantIds));
    const tenantMap = new Map(tenants.map((t) => [t.id, t]));

    const result = await Promise.all(schedules.map((s) => buildScheduleRow(s, tenantMap.get(s.tenantId) ?? null)));
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error listing reminder schedules");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rent-reminders/schedules", async (req, res): Promise<void> => {
  const parsed = CreateReminderSchedulesBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  try {
    const tenant = await db.select().from(tenantsTable).where(eq(tenantsTable.id, parsed.data.tenantId)).limit(1);
    if (!tenant[0]) { res.status(404).json({ error: "Tenant not found" }); return; }

    const rows = parsed.data.scheduledAts.map((sa: Date) => ({
      tenantId: parsed.data.tenantId,
      scheduledAt: sa instanceof Date ? sa : new Date(sa as string),
      status: "pending" as const,
    }));

    const inserted = await db.insert(rentReminderSchedulesTable).values(rows).returning();
    const result = await Promise.all(inserted.map((s) => buildScheduleRow(s, tenant[0]!)));
    res.status(201).json(result);
  } catch (err) {
    req.log.error({ err }, "Error creating reminder schedules");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/rent-reminders/schedules/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "", 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = UpdateReminderScheduleBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  try {
    const updated = await db.update(rentReminderSchedulesTable)
      .set({
        ...(parsed.data.scheduledAt != null ? { scheduledAt: new Date(parsed.data.scheduledAt), status: "pending", sentAt: null, errorMessage: null } : {}),
        updatedAt: new Date(),
      })
      .where(eq(rentReminderSchedulesTable.id, id))
      .returning();

    if (!updated[0]) { res.status(404).json({ error: "Schedule not found" }); return; }

    const tenant = await db.select({ id: tenantsTable.id, prefix: tenantsTable.prefix, firstName: tenantsTable.firstName, lastName: tenantsTable.lastName, building: tenantsTable.building, roomNumber: tenantsTable.roomNumber })
      .from(tenantsTable).where(eq(tenantsTable.id, updated[0]!.tenantId)).limit(1);

    res.json(await buildScheduleRow(updated[0]!, tenant[0] ?? null));
  } catch (err) {
    req.log.error({ err }, "Error updating reminder schedule");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/rent-reminders/schedules/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "", 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  try {
    const deleted = await db.delete(rentReminderSchedulesTable).where(eq(rentReminderSchedulesTable.id, id)).returning();
    if (!deleted[0]) { res.status(404).json({ error: "Schedule not found" }); return; }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting reminder schedule");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/rent-reminders/tenants/:tenantId/history", async (req, res): Promise<void> => {
  const tenantId = parseInt(req.params["tenantId"] ?? "", 10);
  if (isNaN(tenantId)) { res.status(400).json({ error: "Invalid tenantId" }); return; }

  try {
    const schedules = await db.select().from(rentReminderSchedulesTable)
      .where(eq(rentReminderSchedulesTable.tenantId, tenantId))
      .orderBy(rentReminderSchedulesTable.scheduledAt);

    const tenant = await db.select({ id: tenantsTable.id, prefix: tenantsTable.prefix, firstName: tenantsTable.firstName, lastName: tenantsTable.lastName, building: tenantsTable.building, roomNumber: tenantsTable.roomNumber })
      .from(tenantsTable).where(eq(tenantsTable.id, tenantId)).limit(1);

    const result = await Promise.all(schedules.map((s) => buildScheduleRow(s, tenant[0] ?? null)));
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Error fetching reminder history");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/rent-reminders/test-send", async (req, res): Promise<void> => {
  const { toEmail, tenantName } = req.body as { toEmail?: string; tenantName?: string };
  if (!toEmail) { res.status(400).json({ error: "toEmail is required" }); return; }
  try {
    await sendRentReminderEmail({
      toEmail,
      tenantName: tenantName ?? "ผู้เช่าทดสอบ",
      scheduledAt: new Date(),
    });
    res.json({ success: true, message: `ส่งอีเมลทดสอบไปยัง ${toEmail} เรียบร้อย` });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    req.log.error({ err }, "Test email send failed");
    res.status(500).json({ error: msg });
  }
});

export { router as rentRemindersRouter };
