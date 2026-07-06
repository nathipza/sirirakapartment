import { Router, type IRouter, type Request } from "express";
import { db, operatingExpensesTable, operatingExpenseLogsTable } from "@workspace/db";
import { eq, and, desc, asc, ilike, or, gte, lte, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { logger } from "../lib/logger";

export const operatingExpensesRouter: IRouter = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────

function getIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0]?.trim() ?? "";
  return req.socket?.remoteAddress ?? "";
}

function actorEmail(req: Request): string {
  return req.manager?.email ?? "unknown";
}

function buddhistYear(): number {
  return new Date().getFullYear() + 543;
}

function currentMonth(): number {
  return new Date().getMonth() + 1;
}

async function writeLog(opts: {
  req: Request;
  action: string;
  expenseId?: number | null;
  oldData?: unknown;
  newData?: unknown;
}) {
  try {
    await db.insert(operatingExpenseLogsTable).values({
      expenseId: opts.expenseId ?? null,
      action: opts.action,
      actor: actorEmail(opts.req),
      ip: getIp(opts.req),
      oldData: opts.oldData != null ? JSON.stringify(opts.oldData) : null,
      newData: opts.newData != null ? JSON.stringify(opts.newData) : null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to write operating expense log");
  }
}

function fmt(r: typeof operatingExpensesTable.$inferSelect) {
  return {
    ...r,
    expenseDate: r.expenseDate ?? "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

// ─── validation ────────────────────────────────────────────────────────────────

const PayerEntry = z.object({
  name: z.string(),
  amount: z.number().min(0),
});

const CreateBody = z.object({
  building: z.enum(["A", "B"]),
  expenseDate: z.string().min(1),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2500),
  category: z.string().min(1),
  description: z.string().min(1),
  recipient: z.string().default(""),
  amount: z.number().min(0),
  notes: z.string().optional(),
  payers: z.array(PayerEntry).optional(),
});

// ─── list records ──────────────────────────────────────────────────────────────

operatingExpensesRouter.get("/admin/operating-expenses", async (req, res): Promise<void> => {
  try {
    const { building, month, year, category, search, dateFrom, dateTo, sortBy } =
      req.query as Record<string, string>;

    const conditions: ReturnType<typeof eq>[] = [];
    if (building) conditions.push(eq(operatingExpensesTable.building, building));
    if (month) conditions.push(eq(operatingExpensesTable.month, parseInt(month)));
    if (year) conditions.push(eq(operatingExpensesTable.year, parseInt(year)));
    if (category) conditions.push(eq(operatingExpensesTable.category, category));
    if (dateFrom) conditions.push(gte(operatingExpensesTable.expenseDate, dateFrom));
    if (dateTo) conditions.push(lte(operatingExpensesTable.expenseDate, dateTo));
    if (search) {
      conditions.push(
        or(
          ilike(operatingExpensesTable.description, `%${search}%`),
          ilike(operatingExpensesTable.recipient, `%${search}%`),
          ilike(operatingExpensesTable.category, `%${search}%`),
          ilike(operatingExpensesTable.notes, `%${search}%`),
        ) as ReturnType<typeof eq>,
      );
    }

    const orderCol = sortBy === "amount" ? desc(operatingExpensesTable.amount)
      : sortBy === "category" ? asc(operatingExpensesTable.category)
      : desc(operatingExpensesTable.expenseDate);

    const records = await db
      .select()
      .from(operatingExpensesTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(orderCol)
      .limit(500);

    res.json({ records: records.map(fmt) });
  } catch (err) {
    req.log.error({ err }, "Error listing operating expenses");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการโหลดข้อมูล" });
  }
});

// ─── dashboard ─────────────────────────────────────────────────────────────────

operatingExpensesRouter.get("/admin/operating-expenses/dashboard", async (req, res): Promise<void> => {
  try {
    const { building, month, year } = req.query as Record<string, string>;

    const conditions: ReturnType<typeof eq>[] = [];
    if (building) conditions.push(eq(operatingExpensesTable.building, building));
    if (month) conditions.push(eq(operatingExpensesTable.month, parseInt(month)));
    if (year) conditions.push(eq(operatingExpensesTable.year, parseInt(year)));

    const all = await db
      .select()
      .from(operatingExpensesTable)
      .where(conditions.length ? and(...conditions) : undefined);

    const cy = buddhistYear();
    const cm = currentMonth();

    const thisMonth = all.filter((r) => r.year === cy && r.month === cm);
    const thisYear = all.filter((r) => r.year === cy);

    const sumAmount = (rows: typeof all) =>
      rows.reduce((s, r) => s + (typeof r.amount === "number" ? r.amount : Number(r.amount) || 0), 0);

    const byCategory = Object.entries(
      all.reduce<Record<string, { total: number; count: number }>>((acc, r) => {
        if (!acc[r.category]) acc[r.category] = { total: 0, count: 0 };
        acc[r.category]!.total += typeof r.amount === "number" ? r.amount : Number(r.amount) || 0;
        acc[r.category]!.count += 1;
        return acc;
      }, {}),
    ).map(([category, v]) => ({ category, total: v.total, count: v.count }))
      .sort((a, b) => b.total - a.total);

    const latest = await db
      .select()
      .from(operatingExpensesTable)
      .where(building ? eq(operatingExpensesTable.building, building) : undefined)
      .orderBy(desc(operatingExpensesTable.createdAt))
      .limit(5);

    res.json({
      thisMonthTotal: sumAmount(thisMonth),
      thisYearTotal: sumAmount(thisYear),
      allTimeTotal: sumAmount(all),
      count: all.length,
      latestExpenses: latest.map(fmt),
      byCategory,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching dashboard");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการโหลด Dashboard" });
  }
});

// ─── monthly breakdown (for charts) ─────────────────────────────────────────

operatingExpensesRouter.get("/admin/operating-expenses/monthly", async (req, res): Promise<void> => {
  try {
    const { building, year } = req.query as Record<string, string>;
    const targetYear = year ? parseInt(year) : buddhistYear();

    const conditions: ReturnType<typeof eq>[] = [
      eq(operatingExpensesTable.year, targetYear),
    ];
    if (building && building !== "all")
      conditions.push(eq(operatingExpensesTable.building, building));

    const records = await db
      .select()
      .from(operatingExpensesTable)
      .where(and(...conditions));

    const monthly: Record<number, number> = {};
    for (let m = 1; m <= 12; m++) monthly[m] = 0;
    for (const r of records) {
      monthly[r.month] = (monthly[r.month] ?? 0) +
        (typeof r.amount === "number" ? r.amount : Number(r.amount) || 0);
    }
    const result = Object.entries(monthly).map(([m, total]) => ({
      month: parseInt(m),
      total,
    }));

    res.json({ year: targetYear, monthly: result });
  } catch (err) {
    req.log.error({ err }, "Error fetching monthly data");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการโหลดข้อมูลรายเดือน" });
  }
});

// ─── audit logs ────────────────────────────────────────────────────────────────

operatingExpensesRouter.get("/admin/operating-expenses/logs", async (req, res): Promise<void> => {
  try {
    const limit = Math.min(parseInt((req.query.limit as string) ?? "200"), 500);
    const logs = await db
      .select()
      .from(operatingExpenseLogsTable)
      .orderBy(desc(operatingExpenseLogsTable.createdAt))
      .limit(limit);
    const formatted = logs.map((l) => ({
      ...l,
      createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : String(l.createdAt),
    }));
    res.json({ logs: formatted });
  } catch (err) {
    req.log.error({ err }, "Error fetching logs");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการโหลด Log" });
  }
});

// ─── create ────────────────────────────────────────────────────────────────────

operatingExpensesRouter.post("/admin/operating-expenses", async (req, res): Promise<void> => {
  const parsed = CreateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง: " + parsed.error.issues.map((i) => i.message).join(", ") });
    return;
  }
  try {
    const data = parsed.data;
    const [record] = await db
      .insert(operatingExpensesTable)
      .values({
        building: data.building,
        expenseDate: data.expenseDate,
        month: data.month,
        year: data.year,
        category: data.category,
        description: data.description,
        recipient: data.recipient ?? "",
        amount: data.amount,
        notes: data.notes ?? null,
        payers: data.payers && data.payers.length > 0 ? JSON.stringify(data.payers) : null,
        recordedBy: actorEmail(req),
      })
      .returning();
    if (!record) { res.status(500).json({ error: "บันทึกไม่สำเร็จ" }); return; }
    await writeLog({ req, action: "create", expenseId: record.id, newData: fmt(record) });
    res.status(201).json({ record: fmt(record) });
  } catch (err) {
    req.log.error({ err }, "Error creating operating expense");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการบันทึก" });
  }
});

// ─── get single ────────────────────────────────────────────────────────────────

operatingExpensesRouter.get("/admin/operating-expenses/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id ?? "0");
    const [record] = await db
      .select()
      .from(operatingExpensesTable)
      .where(eq(operatingExpensesTable.id, id))
      .limit(1);
    if (!record) { res.status(404).json({ error: "ไม่พบรายการ" }); return; }
    res.json({ record: fmt(record) });
  } catch (err) {
    req.log.error({ err }, "Error fetching operating expense");
    res.status(500).json({ error: "เกิดข้อผิดพลาด" });
  }
});

// ─── update ────────────────────────────────────────────────────────────────────

operatingExpensesRouter.put("/admin/operating-expenses/:id", async (req, res): Promise<void> => {
  const parsed = CreateBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง: " + parsed.error.issues.map((i) => i.message).join(", ") });
    return;
  }
  try {
    const id = parseInt(req.params.id ?? "0");
    const [old] = await db
      .select()
      .from(operatingExpensesTable)
      .where(eq(operatingExpensesTable.id, id))
      .limit(1);
    if (!old) { res.status(404).json({ error: "ไม่พบรายการ" }); return; }

    const data = parsed.data;
    const [updated] = await db
      .update(operatingExpensesTable)
      .set({
        building: data.building,
        expenseDate: data.expenseDate,
        month: data.month,
        year: data.year,
        category: data.category,
        description: data.description,
        recipient: data.recipient ?? "",
        amount: data.amount,
        notes: data.notes ?? null,
        payers: data.payers && data.payers.length > 0 ? JSON.stringify(data.payers) : null,
      })
      .where(eq(operatingExpensesTable.id, id))
      .returning();
    if (!updated) { res.status(500).json({ error: "แก้ไขไม่สำเร็จ" }); return; }
    await writeLog({ req, action: "update", expenseId: id, oldData: fmt(old), newData: fmt(updated) });
    res.json({ record: fmt(updated) });
  } catch (err) {
    req.log.error({ err }, "Error updating operating expense");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการแก้ไข" });
  }
});

// ─── delete ────────────────────────────────────────────────────────────────────

operatingExpensesRouter.delete("/admin/operating-expenses/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id ?? "0");
    const [old] = await db
      .select()
      .from(operatingExpensesTable)
      .where(eq(operatingExpensesTable.id, id))
      .limit(1);
    if (!old) { res.status(404).json({ error: "ไม่พบรายการ" }); return; }
    await db.delete(operatingExpensesTable).where(eq(operatingExpensesTable.id, id));
    await writeLog({ req, action: "delete", expenseId: id, oldData: fmt(old) });
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting operating expense");
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการลบ" });
  }
});
