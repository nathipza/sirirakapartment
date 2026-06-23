import { Router, type IRouter } from "express";
import { eq, ilike, or, and, sql, count } from "drizzle-orm";
import { db, tenantsTable } from "@workspace/db";
import {
  GetTenantParams,
  UpdateTenantStatusParams,
  UpdateTenantStatusBody,
  ListTenantsQueryParams,
  UpdateTenantBody,
} from "@workspace/api-zod";
import { sendTenantApprovalEmail, sendTenantRejectionEmail } from "../lib/email";
import { logger } from "../lib/logger";

const router: IRouter = Router();

export const tenantsPublicRouter: IRouter = Router();

tenantsPublicRouter.get("/tenants/verify", async (req, res): Promise<void> => {
  const name = (typeof req.query["name"] === "string" ? req.query["name"] : "").trim();
  if (!name) {
    res.status(400).json({ error: "name is required" });
    return;
  }
  try {
    const confirmedTenants = await db
      .select({ firstName: tenantsTable.firstName, lastName: tenantsTable.lastName })
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "confirmed"));

    const normalized = name.replace(/\s+/g, " ").toLowerCase();
    const verified = confirmedTenants.some((t) => {
      const fullName = `${t.firstName} ${t.lastName}`.replace(/\s+/g, " ").toLowerCase();
      return fullName === normalized;
    });

    res.json({ verified });
  } catch (err) {
    req.log.error({ err }, "Error verifying tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tenants/stats", async (req, res): Promise<void> => {
  try {
    const [totalRow] = await db.select({ count: count() }).from(tenantsTable);
    const [pendingRow] = await db
      .select({ count: count() })
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "pending"));
    const [confirmedRow] = await db
      .select({ count: count() })
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "confirmed"));
    const [rejectedRow] = await db
      .select({ count: count() })
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "rejected"));

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [todayRow] = await db
      .select({ count: count() })
      .from(tenantsTable)
      .where(sql`${tenantsTable.createdAt} >= ${todayStart.toISOString()}`);

    res.json({
      total: Number(totalRow?.count ?? 0),
      pending: Number(pendingRow?.count ?? 0),
      confirmed: Number(confirmedRow?.count ?? 0),
      rejected: Number(rejectedRow?.count ?? 0),
      todayRegistrations: Number(todayRow?.count ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching tenant stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tenants", async (req, res): Promise<void> => {
  const parsed = ListTenantsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, status, page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;

  try {
    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(tenantsTable.firstName, `%${search}%`),
          ilike(tenantsTable.lastName, `%${search}%`),
          ilike(tenantsTable.phone, `%${search}%`),
          ilike(tenantsTable.email, `%${search}%`),
          ilike(tenantsTable.roomNumber, `%${search}%`),
          ilike(tenantsTable.idCardNumber, `%${search}%`),
        ),
      );
    }

    if (status) {
      conditions.push(eq(tenantsTable.paymentStatus, status));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [tenants, totalRows] = await Promise.all([
      db
        .select()
        .from(tenantsTable)
        .where(where)
        .orderBy(sql`${tenantsTable.createdAt} DESC`)
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(tenantsTable).where(where),
    ]);

    res.json({
      tenants: tenants.map(formatTenant),
      total: Number(totalRows[0]?.count ?? 0),
      page,
      limit,
    });
  } catch (err) {
    req.log.error({ err }, "Error listing tenants");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tenants/:id", async (req, res): Promise<void> => {
  const params = GetTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  try {
    const [tenant] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.id, params.data.id));

    if (!tenant) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error fetching tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/tenants/:id", async (req, res): Promise<void> => {
  const params = GetTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateTenantBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  try {
    const [tenant] = await db
      .update(tenantsTable)
      .set(body.data)
      .where(eq(tenantsTable.id, params.data.id))
      .returning();

    if (!tenant) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error updating tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/tenants/:id/status", async (req, res): Promise<void> => {
  const params = UpdateTenantStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateTenantStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  try {
    const [tenant] = await db
      .update(tenantsTable)
      .set({ paymentStatus: body.data.status })
      .where(eq(tenantsTable.id, params.data.id))
      .returning();

    if (!tenant) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    if (body.data.status === "confirmed") {
      sendTenantApprovalEmail(tenant).catch((err) =>
        logger.error({ err }, "Approval email failed"),
      );
    } else if (body.data.status === "rejected") {
      sendTenantRejectionEmail(tenant).catch((err) =>
        logger.error({ err }, "Rejection email failed"),
      );
    }

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error updating tenant status");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tenants/:id", async (req, res): Promise<void> => {
  const params = GetTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const [deleted] = await db
      .delete(tenantsTable)
      .where(eq(tenantsTable.id, params.data.id))
      .returning({ id: tenantsTable.id });
    if (!deleted) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

function formatTenant(tenant: typeof tenantsTable.$inferSelect) {
  return {
    ...tenant,
    birthDate: tenant.birthDate ?? "",
    moveInDate: tenant.moveInDate ?? "",
    createdAt: tenant.createdAt instanceof Date
      ? tenant.createdAt.toISOString()
      : String(tenant.createdAt),
  };
}

export default router;
