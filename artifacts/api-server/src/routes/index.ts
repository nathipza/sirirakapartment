import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import tenantsRouter, { tenantsPublicRouter } from "./tenants";
import adminAuthRouter from "./admin-auth";
import { publicRoomsRouter, adminRoomsRouter } from "./rooms";
import { residentsRouter } from "./residents";
import { employeesRouter } from "./employees";
import { partnersRouter } from "./partners";
import { publicSettingsRouter, adminSettingsRouter } from "./settings";
import { rentPaymentsPublicRouter, rentPaymentsAdminRouter } from "./rent-payments";
import { rentRemindersRouter } from "./rent-reminders";
import { incomeExpenseRouter } from "./income-expense";
import { operatingExpensesRouter } from "./operating-expenses";
import { securityDepositsRouter } from "./security-deposits";
import { requireAdmin } from "../middleware/requireAdmin";
import { CreateTenantBody } from "@workspace/api-zod";
import { db, tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sendAdminNotificationEmail, sendTenantConfirmationEmail } from "../lib/email";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminAuthRouter);
router.use(storageRouter);
router.use(publicRoomsRouter);
router.use(publicSettingsRouter);
router.use(rentPaymentsPublicRouter);
router.use(tenantsPublicRouter);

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
        coResidentFirstName: data.coResidentFirstName ?? null,
        coResidentLastName: data.coResidentLastName ?? null,
        paymentDepositAmount: data.paymentDepositAmount ?? null,
        paymentAdvanceAmount: data.paymentAdvanceAmount ?? null,
        paymentRentAmount: data.paymentRentAmount ?? null,
        paymentOtherAmount: data.paymentOtherAmount ?? null,
        depositSlipPaths: data.depositSlipPaths ?? null,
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
    const formatted = {
      ...tenant,
      birthDate: tenant.birthDate ?? "",
      moveInDate: tenant.moveInDate ?? "",
      createdAt: tenant.createdAt instanceof Date
        ? tenant.createdAt.toISOString()
        : String(tenant.createdAt),
    };
    sendAdminNotificationEmail(tenant).catch((err) =>
      logger.error({ err }, "Admin email failed"),
    );
    sendTenantConfirmationEmail(tenant).catch((err) =>
      logger.error({ err }, "Tenant confirmation email failed"),
    );
    res.status(201).json(formatted);
  } catch (err) {
    req.log.error({ err }, "Error creating tenant");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.use(requireAdmin, tenantsRouter);
router.use(requireAdmin, adminRoomsRouter);
router.use(requireAdmin, residentsRouter);
router.use(requireAdmin, employeesRouter);
router.use(requireAdmin, partnersRouter);
router.use(requireAdmin, adminSettingsRouter);
router.use(requireAdmin, rentPaymentsAdminRouter);
router.use(requireAdmin, rentRemindersRouter);
router.use(requireAdmin, incomeExpenseRouter);
router.use(requireAdmin, operatingExpensesRouter);
router.use(requireAdmin, securityDepositsRouter);

export default router;
