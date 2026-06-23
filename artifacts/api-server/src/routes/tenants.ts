import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import { eq, ilike, or, and, sql, count } from "drizzle-orm";
import { db, tenantsTable, tenantEditHistoryTable } from "@workspace/db";
import {
  GetTenantParams,
  UpdateTenantStatusParams,
  UpdateTenantStatusBody,
  ListTenantsQueryParams,
  UpdateTenantBody,
} from "@workspace/api-zod";
import { sendTenantApprovalEmail, sendTenantRejectionEmail } from "../lib/email";
import { logger } from "../lib/logger";

const SESSION_SECRET = process.env["SESSION_SECRET"] ?? "changeme-set-SESSION_SECRET";

function signSelfToken(tenantId: number): string {
  const expiry = Date.now() + 24 * 60 * 60 * 1000;
  const payload = `${tenantId}:${expiry}`;
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return Buffer.from(payload).toString("base64url") + "." + sig;
}

function verifySelfToken(token: string): number | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx === -1) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  let payload: string;
  try { payload = Buffer.from(payloadB64, "base64url").toString("utf8"); } catch { return null; }
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  } catch { return null; }
  const colonIdx = payload.lastIndexOf(":");
  if (colonIdx === -1) return null;
  if (Date.now() > Number(payload.slice(colonIdx + 1))) return null;
  const tenantId = Number(payload.slice(0, colonIdx));
  if (!Number.isInteger(tenantId) || tenantId <= 0) return null;
  return tenantId;
}

function getBearerToken(authHeader: unknown): string {
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) return "";
  return authHeader.slice(7).trim();
}

const SELF_EDITABLE_REQUIRED = [
  "phone", "email", "addressHouseNumber", "addressDistrict", "addressProvince",
  "addressCountry", "emergencyContactName", "emergencyContactRelation", "emergencyContactPhone",
] as const;

const SELF_EDITABLE_OPTIONAL = [
  "lineId", "whatsapp", "addressMoo", "addressSoi", "addressRoad",
  "addressSubdistrict", "addressPostalCode", "coResidentFirstName", "coResidentLastName",
  "paymentDepositAmount", "paymentAdvanceAmount", "paymentRentAmount", "paymentOtherAmount",
] as const;

const TRACKED_FIELDS: Record<string, string> = {
  prefix: "คำนำหน้า",
  firstName: "ชื่อ",
  lastName: "นามสกุล",
  idCardNumber: "เลขบัตรประชาชน",
  birthDate: "วันเกิด",
  nationality: "สัญชาติ",
  phone: "เบอร์โทรศัพท์",
  email: "อีเมล",
  lineId: "LINE ID",
  whatsapp: "WhatsApp",
  addressHouseNumber: "บ้านเลขที่",
  addressMoo: "หมู่",
  addressSoi: "ซอย",
  addressRoad: "ถนน",
  addressSubdistrict: "ตำบล/แขวง",
  addressDistrict: "อำเภอ/เขต",
  addressProvince: "จังหวัด",
  addressPostalCode: "รหัสไปรษณีย์",
  addressCountry: "ประเทศ",
  emergencyContactName: "ชื่อผู้ติดต่อฉุกเฉิน",
  emergencyContactRelation: "ความสัมพันธ์ผู้ติดต่อฉุกเฉิน",
  emergencyContactPhone: "เบอร์โทรผู้ติดต่อฉุกเฉิน",
  coResidentFirstName: "ชื่อผู้อยู่ร่วม",
  coResidentLastName: "นามสกุลผู้อยู่ร่วม",
  building: "ตึก",
  roomNumber: "ห้อง",
  moveInDate: "วันที่เข้าอยู่",
  rentalDuration: "ระยะเวลาเช่า",
  smoking: "สูบบุหรี่",
  paymentDepositAmount: "ค่าประกัน",
  paymentAdvanceAmount: "ค่าล่วงหน้า",
  paymentRentAmount: "ค่าเช่า",
  paymentOtherAmount: "ค่าอื่นๆ",
  paymentStatus: "สถานะ",
};

function computeChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Array<{ field: string; label: string; oldValue: string; newValue: string }> {
  return Object.entries(TRACKED_FIELDS)
    .filter(([field]) => String(before[field] ?? "") !== String(after[field] ?? ""))
    .map(([field, label]) => ({
      field,
      label,
      oldValue: String(before[field] ?? ""),
      newValue: String(after[field] ?? ""),
    }));
}

const router: IRouter = Router();

export const tenantsPublicRouter: IRouter = Router();

tenantsPublicRouter.post("/tenants/self-auth", async (req, res): Promise<void> => {
  const body = req.body as Record<string, unknown>;
  const name = typeof body["name"] === "string" ? body["name"].trim() : "";
  const idCardLast4 = typeof body["idCardLast4"] === "string" ? body["idCardLast4"].trim() : "";

  if (!name || !idCardLast4) {
    res.status(400).json({ error: "กรุณากรอกชื่อ-นามสกุล และเลขบัตรประชาชน 4 ตัวสุดท้าย" });
    return;
  }
  if (!/^\d{4}$/.test(idCardLast4)) {
    res.status(400).json({ error: "กรุณากรอกเลขบัตรประชาชน 4 ตัวสุดท้าย (ตัวเลขเท่านั้น)" });
    return;
  }

  try {
    const confirmedTenants = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "confirmed"));

    const normalizedInput = name.replace(/\s+/g, " ").toLowerCase();
    const match = confirmedTenants.find((t) => {
      const fullName = `${t.firstName} ${t.lastName}`.replace(/\s+/g, " ").toLowerCase();
      return fullName === normalizedInput && t.idCardNumber.slice(-4) === idCardLast4;
    });

    if (!match) {
      res.status(401).json({ error: "ไม่พบข้อมูลผู้เช่า หรือข้อมูลไม่ถูกต้อง" });
      return;
    }

    const token = signSelfToken(match.id);
    res.json({ token });
  } catch (err) {
    req.log.error({ err }, "Error in self-auth");
    res.status(500).json({ error: "Internal server error" });
  }
});

tenantsPublicRouter.get("/tenants/self", async (req, res): Promise<void> => {
  const token = getBearerToken(req.headers["authorization"]);
  const tenantId = verifySelfToken(token);
  if (!tenantId) {
    res.status(401).json({ error: "กรุณาเข้าสู่ระบบใหม่" });
    return;
  }

  try {
    const [tenant] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.id, tenantId));

    if (!tenant || tenant.paymentStatus !== "confirmed") {
      res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึงข้อมูล" });
      return;
    }

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error fetching self tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

tenantsPublicRouter.put("/tenants/self", async (req, res): Promise<void> => {
  const token = getBearerToken(req.headers["authorization"]);
  const tenantId = verifySelfToken(token);
  if (!tenantId) {
    res.status(401).json({ error: "กรุณาเข้าสู่ระบบใหม่" });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const update: Record<string, string | null | Date> = {};

  for (const field of SELF_EDITABLE_REQUIRED) {
    if (field in body) {
      const val = body[field];
      update[field] = typeof val === "string" ? val.trim() : "";
    }
  }
  for (const field of SELF_EDITABLE_OPTIONAL) {
    if (field in body) {
      const val = body[field];
      update[field] = typeof val === "string" && val.trim() ? val.trim() : null;
    }
  }
  update["selfEditedAt"] = new Date();

  try {
    const [existingTenant] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.id, tenantId));

    if (!existingTenant || existingTenant.paymentStatus !== "confirmed") {
      res.status(403).json({ error: "ไม่มีสิทธิ์แก้ไขข้อมูล" });
      return;
    }

    const [tenant] = await db
      .update(tenantsTable)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .set(update as any)
      .where(eq(tenantsTable.id, tenantId))
      .returning();

    if (!tenant) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    const changes = computeChanges(
      existingTenant as unknown as Record<string, unknown>,
      tenant as unknown as Record<string, unknown>,
    );
    if (changes.length > 0) {
      await db.insert(tenantEditHistoryTable).values({
        tenantId,
        editedBy: "customer",
        changes: JSON.stringify(changes),
      });
    }

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error in self update tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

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
    const [before] = await db
      .select()
      .from(tenantsTable)
      .where(eq(tenantsTable.id, params.data.id));

    if (!before) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    const [tenant] = await db
      .update(tenantsTable)
      .set(body.data)
      .where(eq(tenantsTable.id, params.data.id))
      .returning();

    if (!tenant) {
      res.status(404).json({ error: "ไม่พบข้อมูลผู้เช่า" });
      return;
    }

    const changes = computeChanges(
      before as unknown as Record<string, unknown>,
      tenant as unknown as Record<string, unknown>,
    );
    if (changes.length > 0) {
      await db.insert(tenantEditHistoryTable).values({
        tenantId: params.data.id,
        editedBy: "admin",
        changes: JSON.stringify(changes),
      });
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

router.get("/tenants/:id/history", async (req, res): Promise<void> => {
  const params = GetTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  try {
    const history = await db
      .select()
      .from(tenantEditHistoryTable)
      .where(eq(tenantEditHistoryTable.tenantId, params.data.id))
      .orderBy(sql`${tenantEditHistoryTable.editedAt} DESC`);

    res.json(history.map((h) => ({
      ...h,
      changes: JSON.parse(h.changes) as Array<{ field: string; label: string; oldValue: string; newValue: string }>,
      editedAt: h.editedAt instanceof Date ? h.editedAt.toISOString() : String(h.editedAt),
    })));
  } catch (err) {
    req.log.error({ err }, "Error fetching tenant history");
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
