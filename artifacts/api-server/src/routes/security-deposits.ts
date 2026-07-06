import { Router, type IRouter, type Request } from "express";
import { db, securityDepositsTable, securityDepositLogsTable } from "@workspace/db";
import { eq, and, desc, ilike, or, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { logger } from "../lib/logger";

export const securityDepositsRouter: IRouter = Router();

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
  depositId?: number | null;
  oldData?: unknown;
  newData?: unknown;
}) {
  try {
    await db.insert(securityDepositLogsTable).values({
      depositId: opts.depositId ?? null,
      action: opts.action,
      actor: actorEmail(opts.req),
      ip: getIp(opts.req),
      oldData: opts.oldData != null ? JSON.stringify(opts.oldData) : null,
      newData: opts.newData != null ? JSON.stringify(opts.newData) : null,
    });
  } catch (err) {
    logger.error({ err }, "Failed to write security deposit log");
  }
}

function fmtRow(r: typeof securityDepositsTable.$inferSelect) {
  return {
    ...r,
    depositDate: r.depositDate ?? "",
    contractStartDate: r.contractStartDate ?? "",
    contractEndDate: r.contractEndDate ?? "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

const STATUSES = ["residing", "contract_ended", "moved_out", "returned", "forfeited"] as const;

const CreateBody = z.object({
  building: z.enum(["A", "B"]),
  roomNumber: z.string().min(1),
  tenantName: z.string().min(1),
  depositAmount: z.number().min(0),
  depositDate: z.string().min(1),
  contractStartDate: z.string().min(1),
  contractEndDate: z.string().min(1),
  status: z.enum(STATUSES),
  returnAmount: z.number().min(0).optional(),
  returnDate: z.string().optional(),
  returnRecipient: z.string().optional(),
  forfeitAmount: z.number().min(0).optional(),
  forfeitReason: z.string().optional(),
  forfeitDate: z.string().optional(),
  deductionAmount: z.number().min(0).optional(),
  notes: z.string().optional(),
});

// ─── dashboard ──────────────────────────────────────────────────────────────

securityDepositsRouter.get("/admin/security-deposits/dashboard", async (req, res): Promise<void> => {
  try {
    const { building } = req.query as Record<string, string>;
    const conditions = building && building !== "all"
      ? [eq(securityDepositsTable.building, building)]
      : [];

    const rows = await db.select().from(securityDepositsTable).where(and(...conditions));

    const totalDeposit = rows.reduce((s, r) => s + (r.depositAmount ?? 0), 0);
    const totalRooms = rows.length;
    const returnedRooms = rows.filter((r) => r.status === "returned").length;
    const forfeitedRooms = rows.filter((r) => r.status === "forfeited").length;
    const pendingRooms = rows.filter((r) => !["returned", "forfeited"].includes(r.status)).length;
    const totalReturnedAmount = rows
      .filter((r) => r.status === "returned")
      .reduce((s, r) => s + (r.returnAmount ?? 0), 0);
    const totalForfeitedAmount = rows
      .filter((r) => r.status === "forfeited")
      .reduce((s, r) => s + (r.forfeitAmount ?? 0), 0);
    const remainingAmount = totalDeposit - totalReturnedAmount - totalForfeitedAmount;

    res.json({
      totalDeposit,
      totalRooms,
      returnedRooms,
      forfeitedRooms,
      pendingRooms,
      totalReturnedAmount,
      totalForfeitedAmount,
      remainingAmount,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching security deposit dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── list ────────────────────────────────────────────────────────────────────

securityDepositsRouter.get("/admin/security-deposits", async (req, res): Promise<void> => {
  try {
    const { building, status, search, month, year } = req.query as Record<string, string>;

    const conditions: ReturnType<typeof eq>[] = [];
    if (building && building !== "all") conditions.push(eq(securityDepositsTable.building, building));
    if (status && status !== "all") conditions.push(eq(securityDepositsTable.status, status));
    if (month && month !== "all") {
      const m = String(parseInt(month)).padStart(2, "0");
      conditions.push(ilike(securityDepositsTable.depositDate, `%-${m}-%`) as ReturnType<typeof eq>);
    }
    if (year && year !== "all") {
      const gregorianYear = parseInt(year) - 543;
      conditions.push(ilike(securityDepositsTable.depositDate, `${gregorianYear}-%`) as ReturnType<typeof eq>);
    }
    if (search) {
      conditions.push(
        or(
          ilike(securityDepositsTable.roomNumber, `%${search}%`),
          ilike(securityDepositsTable.tenantName, `%${search}%`),
        ) as ReturnType<typeof eq>,
      );
    }

    const rows = await db
      .select()
      .from(securityDepositsTable)
      .where(and(...conditions))
      .orderBy(desc(securityDepositsTable.createdAt));

    res.json({ data: rows.map(fmtRow), total: rows.length });
  } catch (err) {
    req.log.error({ err }, "Error listing security deposits");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── get single ──────────────────────────────────────────────────────────────

securityDepositsRouter.get("/admin/security-deposits/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id ?? "");
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const [row] = await db.select().from(securityDepositsTable).where(eq(securityDepositsTable.id, id)).limit(1);
    if (!row) { res.status(404).json({ error: "Not found" }); return; }
    res.json(fmtRow(row));
  } catch (err) {
    req.log.error({ err }, "Error fetching security deposit");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── create ──────────────────────────────────────────────────────────────────

securityDepositsRouter.post("/admin/security-deposits", async (req, res): Promise<void> => {
  try {
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
    const data = parsed.data;
    const [row] = await db
      .insert(securityDepositsTable)
      .values({
        building: data.building,
        roomNumber: data.roomNumber,
        tenantName: data.tenantName,
        depositAmount: data.depositAmount,
        depositDate: data.depositDate,
        contractStartDate: data.contractStartDate,
        contractEndDate: data.contractEndDate,
        status: data.status,
        returnAmount: data.returnAmount ?? null,
        returnDate: data.returnDate ?? null,
        returnRecipient: data.returnRecipient ?? null,
        forfeitAmount: data.forfeitAmount ?? null,
        forfeitReason: data.forfeitReason ?? null,
        forfeitDate: data.forfeitDate ?? null,
        deductionAmount: data.deductionAmount ?? null,
        notes: data.notes ?? null,
        recordedBy: actorEmail(req),
      })
      .returning();
    if (!row) { res.status(500).json({ error: "Insert failed" }); return; }
    await writeLog({ req, action: "create", depositId: row.id, newData: row });
    res.status(201).json(fmtRow(row));
  } catch (err) {
    req.log.error({ err }, "Error creating security deposit");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── update ──────────────────────────────────────────────────────────────────

securityDepositsRouter.put("/admin/security-deposits/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id ?? "");
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
    const data = parsed.data;
    const [old] = await db.select().from(securityDepositsTable).where(eq(securityDepositsTable.id, id)).limit(1);
    if (!old) { res.status(404).json({ error: "Not found" }); return; }
    const [row] = await db
      .update(securityDepositsTable)
      .set({
        building: data.building,
        roomNumber: data.roomNumber,
        tenantName: data.tenantName,
        depositAmount: data.depositAmount,
        depositDate: data.depositDate,
        contractStartDate: data.contractStartDate,
        contractEndDate: data.contractEndDate,
        status: data.status,
        returnAmount: data.returnAmount ?? null,
        returnDate: data.returnDate ?? null,
        returnRecipient: data.returnRecipient ?? null,
        forfeitAmount: data.forfeitAmount ?? null,
        forfeitReason: data.forfeitReason ?? null,
        forfeitDate: data.forfeitDate ?? null,
        deductionAmount: data.deductionAmount ?? null,
        notes: data.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(securityDepositsTable.id, id))
      .returning();
    if (!row) { res.status(500).json({ error: "Update failed" }); return; }
    await writeLog({ req, action: "update", depositId: id, oldData: old, newData: row });
    res.json(fmtRow(row));
  } catch (err) {
    req.log.error({ err }, "Error updating security deposit");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── delete ──────────────────────────────────────────────────────────────────

securityDepositsRouter.delete("/admin/security-deposits/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id ?? "");
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const [old] = await db.select().from(securityDepositsTable).where(eq(securityDepositsTable.id, id)).limit(1);
    if (!old) { res.status(404).json({ error: "Not found" }); return; }
    await db.delete(securityDepositsTable).where(eq(securityDepositsTable.id, id));
    await writeLog({ req, action: "delete", depositId: id, oldData: old });
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting security deposit");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── logs ────────────────────────────────────────────────────────────────────

securityDepositsRouter.get("/admin/security-deposits/logs/all", async (req, res): Promise<void> => {
  try {
    const { depositId } = req.query as Record<string, string>;
    const conditions: ReturnType<typeof eq>[] = [];
    if (depositId) conditions.push(eq(securityDepositLogsTable.depositId, parseInt(depositId)));
    const rows = await db
      .select()
      .from(securityDepositLogsTable)
      .where(and(...conditions))
      .orderBy(desc(securityDepositLogsTable.createdAt))
      .limit(200);
    res.json({
      data: rows.map((r) => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching security deposit logs");
    res.status(500).json({ error: "Internal server error" });
  }
});
