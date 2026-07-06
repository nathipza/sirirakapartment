import { Router, type IRouter, type Request } from "express";
import { db, incomeExpenseRecordsTable, incomeExpenseClosingsTable, incomeExpenseLogsTable } from "@workspace/db";
import { eq, and, desc, asc, ilike, or, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { logger } from "../lib/logger";

export const incomeExpenseRouter: IRouter = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────

function getIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0]?.trim() ?? "";
  return req.socket?.remoteAddress ?? "";
}

function actorEmail(req: Request): string {
  return req.manager?.email ?? "unknown";
}

async function writeLog(opts: {
  req: Request;
  action: string;
  recordId?: number | null;
  oldData?: unknown;
  newData?: unknown;
}) {
  try {
    await db.insert(incomeExpenseLogsTable).values({
      recordId: opts.recordId ?? null,
      action: opts.action,
      actor: actorEmail(opts.req),
      ip: getIp(opts.req),
      oldData: opts.oldData != null ? JSON.stringify(opts.oldData) : null,
      newData: opts.newData != null ? JSON.stringify(opts.newData) : null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to write income-expense log");
  }
}

function calcTotal(d: {
  depositAmount: number;
  rentAmount: number;
  waterAmount: number;
  electricityAmount: number;
  followupAmount: number;
  outstandingAmount: number;
  otherIncome: number;
  otherExpense: number;
}): number {
  return (
    d.depositAmount +
    d.rentAmount +
    d.waterAmount +
    d.electricityAmount +
    d.followupAmount +
    d.outstandingAmount +
    d.otherIncome -
    d.otherExpense
  );
}

function fmt(r: typeof incomeExpenseRecordsTable.$inferSelect) {
  return {
    ...r,
    recordedDate: r.recordedDate ?? "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

// ─── validation schemas ────────────────────────────────────────────────────────

const RecordBody = z.object({
  building: z.enum(["A", "B"]),
  roomNumber: z.string().min(1),
  month: z.string().min(1),
  recordedDate: z.string().min(1),
  depositAmount: z.number().int().min(0).default(0),
  rentAmount: z.number().int().min(0).default(0),
  waterAmount: z.number().int().min(0).default(0),
  electricityAmount: z.number().int().min(0).default(0),
  followupAmount: z.number().int().min(0).default(0),
  outstandingAmount: z.number().int().min(0).default(0),
  otherIncome: z.number().int().min(0).default(0),
  otherExpense: z.number().int().min(0).default(0),
  status: z.enum(["unpaid", "partial", "paid"]).default("unpaid"),
  notes: z.string().optional(),
});

const ClosingBody = z.object({
  building: z.enum(["A", "B"]),
  year: z.number().int().min(2500),
  month: z.number().int().min(1).max(12),
});

// ─── list records ──────────────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/records", async (req, res): Promise<void> => {
  try {
    const { building, month, year, status, room, search, sortBy } = req.query as Record<string, string>;

    const conditions = [];
    if (building) conditions.push(eq(incomeExpenseRecordsTable.building, building));
    if (status && status !== "all") conditions.push(eq(incomeExpenseRecordsTable.status, status));
    if (room) conditions.push(ilike(incomeExpenseRecordsTable.roomNumber, `%${room}%`));

    // month = "2569-07"
    if (month && year) {
      const pad = String(Number(month)).padStart(2, "0");
      conditions.push(ilike(incomeExpenseRecordsTable.month, `${year}-${pad}`));
    } else if (year) {
      conditions.push(ilike(incomeExpenseRecordsTable.month, `${year}-%`));
    } else if (month && !year) {
      const pad = String(Number(month)).padStart(2, "0");
      conditions.push(ilike(incomeExpenseRecordsTable.month, `%-${pad}`));
    }

    if (search) {
      conditions.push(
        or(
          ilike(incomeExpenseRecordsTable.roomNumber, `%${search}%`),
          ilike(incomeExpenseRecordsTable.notes, `%${search}%`),
          ilike(incomeExpenseRecordsTable.month, `%${search}%`),
          ilike(incomeExpenseRecordsTable.status, `%${search}%`),
        ) ?? sql`1=1`
      );
    }

    const orderCol =
      sortBy === "room"
        ? asc(incomeExpenseRecordsTable.roomNumber)
        : desc(incomeExpenseRecordsTable.createdAt);

    const rows = await db
      .select()
      .from(incomeExpenseRecordsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderCol);

    res.json({ records: rows.map(fmt) });
  } catch (err) {
    req.log.error({ err }, "Error listing income-expense records");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── get one ──────────────────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/records/:id", async (req, res): Promise<void> => {
  try {
    const id = Number(req.params["id"]);
    const [row] = await db
      .select()
      .from(incomeExpenseRecordsTable)
      .where(eq(incomeExpenseRecordsTable.id, id))
      .limit(1);
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(fmt(row));
  } catch (err) {
    req.log.error({ err }, "Error getting income-expense record");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── create ───────────────────────────────────────────────────────────────────

incomeExpenseRouter.post("/admin/income-expense/records", async (req, res): Promise<void> => {
  const parsed = RecordBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;

  // check if period is locked
  const [yearStr, monthStr] = d.month.split("-");
  const yearNum = Number(yearStr);
  const monthNum = Number(monthStr);
  const [closing] = await db
    .select()
    .from(incomeExpenseClosingsTable)
    .where(
      and(
        eq(incomeExpenseClosingsTable.building, d.building),
        eq(incomeExpenseClosingsTable.year, yearNum),
        eq(incomeExpenseClosingsTable.month, monthNum),
      )
    )
    .limit(1);
  if (closing) {
    res.status(409).json({ error: `งวดเดือนนี้ปิดแล้ว ไม่สามารถเพิ่มข้อมูลได้ (ปิดโดย ${closing.closedBy})` });
    return;
  }

  try {
    const totalNet = calcTotal(d);
    const [row] = await db
      .insert(incomeExpenseRecordsTable)
      .values({
        building: d.building,
        roomNumber: d.roomNumber,
        month: d.month,
        recordedDate: d.recordedDate,
        depositAmount: d.depositAmount,
        rentAmount: d.rentAmount,
        waterAmount: d.waterAmount,
        electricityAmount: d.electricityAmount,
        followupAmount: d.followupAmount,
        outstandingAmount: d.outstandingAmount,
        otherIncome: d.otherIncome,
        otherExpense: d.otherExpense,
        totalNet,
        status: d.status,
        notes: d.notes ?? null,
        recordedBy: actorEmail(req),
      })
      .returning();
    if (!row) { res.status(500).json({ error: "Insert failed" }); return; }
    await writeLog({ req, action: "create", recordId: row.id, newData: row });
    res.status(201).json(fmt(row));
  } catch (err) {
    req.log.error({ err }, "Error creating income-expense record");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── update ───────────────────────────────────────────────────────────────────

incomeExpenseRouter.put("/admin/income-expense/records/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  const parsed = RecordBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;

  try {
    const [existing] = await db
      .select()
      .from(incomeExpenseRecordsTable)
      .where(eq(incomeExpenseRecordsTable.id, id))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    if (existing.isLocked) { res.status(409).json({ error: "รายการนี้ถูกล็อกแล้ว ไม่สามารถแก้ไขได้" }); return; }

    // check period closing
    const [yearStr, monthStr] = d.month.split("-");
    const [closing] = await db
      .select()
      .from(incomeExpenseClosingsTable)
      .where(
        and(
          eq(incomeExpenseClosingsTable.building, d.building),
          eq(incomeExpenseClosingsTable.year, Number(yearStr)),
          eq(incomeExpenseClosingsTable.month, Number(monthStr)),
        )
      )
      .limit(1);
    if (closing) {
      res.status(409).json({ error: `งวดเดือนนี้ปิดแล้ว ไม่สามารถแก้ไขได้ (ปิดโดย ${closing.closedBy})` });
      return;
    }

    const totalNet = calcTotal(d);
    const [updated] = await db
      .update(incomeExpenseRecordsTable)
      .set({
        building: d.building,
        roomNumber: d.roomNumber,
        month: d.month,
        recordedDate: d.recordedDate,
        depositAmount: d.depositAmount,
        rentAmount: d.rentAmount,
        waterAmount: d.waterAmount,
        electricityAmount: d.electricityAmount,
        followupAmount: d.followupAmount,
        outstandingAmount: d.outstandingAmount,
        otherIncome: d.otherIncome,
        otherExpense: d.otherExpense,
        totalNet,
        status: d.status,
        notes: d.notes ?? null,
      })
      .where(eq(incomeExpenseRecordsTable.id, id))
      .returning();
    if (!updated) { res.status(500).json({ error: "Update failed" }); return; }
    await writeLog({ req, action: "update", recordId: id, oldData: existing, newData: updated });
    res.json(fmt(updated));
  } catch (err) {
    req.log.error({ err }, "Error updating income-expense record");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── delete ───────────────────────────────────────────────────────────────────

incomeExpenseRouter.delete("/admin/income-expense/records/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  try {
    const [existing] = await db
      .select()
      .from(incomeExpenseRecordsTable)
      .where(eq(incomeExpenseRecordsTable.id, id))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    if (existing.isLocked) { res.status(409).json({ error: "รายการนี้ถูกล็อกแล้ว ไม่สามารถลบได้" }); return; }

    // check period closing
    const [yearStr, monthStr] = existing.month.split("-");
    const [closing] = await db
      .select()
      .from(incomeExpenseClosingsTable)
      .where(
        and(
          eq(incomeExpenseClosingsTable.building, existing.building),
          eq(incomeExpenseClosingsTable.year, Number(yearStr)),
          eq(incomeExpenseClosingsTable.month, Number(monthStr)),
        )
      )
      .limit(1);
    if (closing) {
      res.status(409).json({ error: `งวดเดือนนี้ปิดแล้ว ไม่สามารถลบได้ (ปิดโดย ${closing.closedBy})` });
      return;
    }

    await db.delete(incomeExpenseRecordsTable).where(eq(incomeExpenseRecordsTable.id, id));
    await writeLog({ req, action: "delete", recordId: id, oldData: existing });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting income-expense record");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── dashboard stats ──────────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/dashboard", async (req, res): Promise<void> => {
  try {
    const { building, year, month } = req.query as Record<string, string>;
    const conditions = [];
    if (building && building !== "all") conditions.push(eq(incomeExpenseRecordsTable.building, building));
    if (year && month) {
      const pad = String(Number(month)).padStart(2, "0");
      conditions.push(eq(incomeExpenseRecordsTable.month, `${year}-${pad}`));
    } else if (year) {
      conditions.push(ilike(incomeExpenseRecordsTable.month, `${year}-%`));
    }

    const rows = await db
      .select()
      .from(incomeExpenseRecordsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    let totalIncome = 0;
    let totalExpense = 0;
    let totalOutstanding = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    const rooms = new Set<string>();

    for (const r of rows) {
      const income = r.depositAmount + r.rentAmount + r.waterAmount + r.electricityAmount + r.followupAmount + r.outstandingAmount + r.otherIncome;
      totalIncome += income;
      totalExpense += r.otherExpense;
      if (r.status !== "paid") totalOutstanding += r.totalNet;
      if (r.status === "paid") paidCount++;
      else unpaidCount++;
      rooms.add(`${r.building}-${r.roomNumber}`);
    }

    // current month stats
    const now = new Date();
    const curBuddhistYear = now.getFullYear() + 543;
    const curMonth = String(now.getMonth() + 1).padStart(2, "0");
    const curMonthKey = `${curBuddhistYear}-${curMonth}`;
    const curYearStr = String(curBuddhistYear);

    const thisMonthRows = rows.filter((r) => r.month === curMonthKey);
    const thisMonthIncome = thisMonthRows.reduce((s, r) => s + r.depositAmount + r.rentAmount + r.waterAmount + r.electricityAmount + r.followupAmount + r.outstandingAmount + r.otherIncome, 0);

    const thisYearRows = rows.filter((r) => r.month.startsWith(`${curYearStr}-`));
    const thisYearIncome = thisYearRows.reduce((s, r) => s + r.depositAmount + r.rentAmount + r.waterAmount + r.electricityAmount + r.followupAmount + r.outstandingAmount + r.otherIncome, 0);

    res.json({
      totalIncome,
      totalExpense,
      profit: totalIncome - totalExpense,
      totalOutstanding,
      totalRooms: rooms.size,
      paidCount,
      unpaidCount,
      thisMonthIncome,
      thisYearIncome,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching income-expense dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── closings ─────────────────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/closings", async (req, res): Promise<void> => {
  try {
    const { building } = req.query as Record<string, string>;
    const conditions = building ? [eq(incomeExpenseClosingsTable.building, building)] : [];
    const rows = await db
      .select()
      .from(incomeExpenseClosingsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(incomeExpenseClosingsTable.closedAt));
    res.json({
      closings: rows.map((r) => ({
        ...r,
        closedAt: r.closedAt instanceof Date ? r.closedAt.toISOString() : String(r.closedAt),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Error listing closings");
    res.status(500).json({ error: "Internal server error" });
  }
});

incomeExpenseRouter.post("/admin/income-expense/closings", async (req, res): Promise<void> => {
  const parsed = ClosingBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { building, year, month } = parsed.data;
  try {
    const [existing] = await db
      .select()
      .from(incomeExpenseClosingsTable)
      .where(
        and(
          eq(incomeExpenseClosingsTable.building, building),
          eq(incomeExpenseClosingsTable.year, year),
          eq(incomeExpenseClosingsTable.month, month),
        )
      )
      .limit(1);
    if (existing) { res.status(409).json({ error: "งวดนี้ปิดไปแล้ว" }); return; }

    const [row] = await db
      .insert(incomeExpenseClosingsTable)
      .values({ building, year, month, closedBy: actorEmail(req) })
      .returning();
    if (!row) { res.status(500).json({ error: "Insert failed" }); return; }
    await writeLog({ req, action: "close_period", newData: { building, year, month } });
    res.status(201).json({
      ...row,
      closedAt: row.closedAt instanceof Date ? row.closedAt.toISOString() : String(row.closedAt),
    });
  } catch (err) {
    req.log.error({ err }, "Error closing period");
    res.status(500).json({ error: "Internal server error" });
  }
});

incomeExpenseRouter.delete("/admin/income-expense/closings/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  try {
    const [existing] = await db
      .select()
      .from(incomeExpenseClosingsTable)
      .where(eq(incomeExpenseClosingsTable.id, id))
      .limit(1);
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    await db.delete(incomeExpenseClosingsTable).where(eq(incomeExpenseClosingsTable.id, id));
    await writeLog({ req, action: "unlock_period", oldData: existing });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Error unlocking period");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── audit logs ───────────────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/logs", async (req, res): Promise<void> => {
  try {
    const limit = Math.min(Number(req.query["limit"] ?? 200), 500);
    const rows = await db
      .select()
      .from(incomeExpenseLogsTable)
      .orderBy(desc(incomeExpenseLogsTable.createdAt))
      .limit(limit);
    res.json({
      logs: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Error listing logs");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── backup (export all) ──────────────────────────────────────────────────────

incomeExpenseRouter.get("/admin/income-expense/backup", async (req, res): Promise<void> => {
  try {
    const records = await db.select().from(incomeExpenseRecordsTable).orderBy(asc(incomeExpenseRecordsTable.id));
    const closings = await db.select().from(incomeExpenseClosingsTable).orderBy(asc(incomeExpenseClosingsTable.id));
    await writeLog({ req, action: "backup" });
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      records: records.map(fmt),
      closings: closings.map((c) => ({
        ...c,
        closedAt: c.closedAt instanceof Date ? c.closedAt.toISOString() : String(c.closedAt),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Error exporting backup");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── restore ──────────────────────────────────────────────────────────────────

const RestoreBody = z.object({
  version: z.number(),
  records: z.array(z.object({
    building: z.string(),
    roomNumber: z.string(),
    month: z.string(),
    recordedDate: z.string(),
    depositAmount: z.number().default(0),
    rentAmount: z.number().default(0),
    waterAmount: z.number().default(0),
    electricityAmount: z.number().default(0),
    followupAmount: z.number().default(0),
    outstandingAmount: z.number().default(0),
    otherIncome: z.number().default(0),
    otherExpense: z.number().default(0),
    totalNet: z.number().default(0),
    status: z.string().default("unpaid"),
    notes: z.string().nullable().optional(),
    recordedBy: z.string().default("restore"),
    isLocked: z.boolean().default(false),
  })),
  closings: z.array(z.object({
    building: z.string(),
    year: z.number(),
    month: z.number(),
    closedBy: z.string(),
  })).optional(),
});

incomeExpenseRouter.post("/admin/income-expense/restore", async (req, res): Promise<void> => {
  const parsed = RestoreBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { records, closings } = parsed.data;
  try {
    let insertedRecords = 0;
    let insertedClosings = 0;
    for (const r of records) {
      await db.insert(incomeExpenseRecordsTable).values({
        building: r.building,
        roomNumber: r.roomNumber,
        month: r.month,
        recordedDate: r.recordedDate,
        depositAmount: r.depositAmount,
        rentAmount: r.rentAmount,
        waterAmount: r.waterAmount,
        electricityAmount: r.electricityAmount,
        followupAmount: r.followupAmount,
        outstandingAmount: r.outstandingAmount,
        otherIncome: r.otherIncome,
        otherExpense: r.otherExpense,
        totalNet: r.totalNet,
        status: r.status,
        notes: r.notes ?? null,
        recordedBy: r.recordedBy,
        isLocked: r.isLocked,
      });
      insertedRecords++;
    }
    for (const c of closings ?? []) {
      const [existing] = await db
        .select()
        .from(incomeExpenseClosingsTable)
        .where(
          and(
            eq(incomeExpenseClosingsTable.building, c.building),
            eq(incomeExpenseClosingsTable.year, c.year),
            eq(incomeExpenseClosingsTable.month, c.month),
          )
        )
        .limit(1);
      if (!existing) {
        await db.insert(incomeExpenseClosingsTable).values({
          building: c.building,
          year: c.year,
          month: c.month,
          closedBy: c.closedBy,
        });
        insertedClosings++;
      }
    }
    await writeLog({ req, action: "restore", newData: { insertedRecords, insertedClosings } });
    res.json({ ok: true, insertedRecords, insertedClosings });
  } catch (err) {
    req.log.error({ err }, "Error restoring backup");
    res.status(500).json({ error: "Internal server error" });
  }
});
