import { Router, type IRouter } from "express";
import { eq, ilike, or, and, sql, count } from "drizzle-orm";
import { db, tenantsTable } from "@workspace/db";
import {
  CreateTenantBody,
  GetTenantParams,
  UpdateTenantStatusParams,
  UpdateTenantStatusBody,
  ListTenantsQueryParams,
} from "@workspace/api-zod";
import { sendAdminNotificationEmail, sendTenantConfirmationEmail } from "../lib/email";
import { logger } from "../lib/logger";

const router: IRouter = Router();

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

router.post("/tenants", async (req, res): Promise<void> => {
  const parsed = CreateTenantBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;

  try {
    const existing = await db
      .select({ id: tenantsTable.id })
      .from(tenantsTable)
      .where(eq(tenantsTable.idCardNumber, data.idCardNumber))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: "เลขบัตรประชาชน/หนังสือเดินทางนี้ถูกลงทะเบียนแล้ว" });
      return;
    }

    const [tenant] = await db
      .insert(tenantsTable)
      .values({
        prefix: data.prefix,
        firstName: data.firstName,
        lastName: data.lastName,
        idCardNumber: data.idCardNumber,
        birthDate: data.birthDate,
        nationality: data.nationality,
        phone: data.phone,
        email: data.email,
        lineId: data.lineId ?? null,
        whatsapp: data.whatsapp ?? null,
        addressHouseNumber: data.addressHouseNumber,
        addressMoo: data.addressMoo ?? null,
        addressSoi: data.addressSoi ?? null,
        addressRoad: data.addressRoad ?? null,
        addressSubdistrict: data.addressSubdistrict ?? null,
        addressDistrict: data.addressDistrict,
        addressProvince: data.addressProvince,
        addressPostalCode: data.addressPostalCode ?? null,
        addressCountry: data.addressCountry,
        emergencyContactName: data.emergencyContactName,
        emergencyContactRelation: data.emergencyContactRelation,
        emergencyContactPhone: data.emergencyContactPhone,
        building: data.building,
        roomNumber: data.roomNumber,
        moveInDate: data.moveInDate,
        rentalDuration: data.rentalDuration,
        smoking: data.smoking,
        idCardImagePath: data.idCardImagePath ?? null,
        houseRegistrationImagePath: data.houseRegistrationImagePath ?? null,
        passportImagePath: data.passportImagePath ?? null,
        carRegistrationImagePath: data.carRegistrationImagePath ?? null,
        motorcycleRegistrationImagePath: data.motorcycleRegistrationImagePath ?? null,
        depositSlipPath: data.depositSlipPath ?? null,
        rentSlipPath: data.rentSlipPath ?? null,
        consentPrivacy: data.consentPrivacy,
        consentRentalAgreement: data.consentRentalAgreement,
        consentRefundPolicy: data.consentRefundPolicy,
        consentRules: data.consentRules,
        paymentStatus: "pending",
      })
      .returning();

    if (!tenant) {
      res.status(500).json({ error: "Failed to create tenant" });
      return;
    }

    sendAdminNotificationEmail(tenant).catch((err) =>
      logger.error({ err }, "Admin email failed"),
    );
    sendTenantConfirmationEmail(tenant).catch((err) =>
      logger.error({ err }, "Tenant confirmation email failed"),
    );

    res.status(201).json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error creating tenant");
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

    res.json(formatTenant(tenant));
  } catch (err) {
    req.log.error({ err }, "Error updating tenant status");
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
