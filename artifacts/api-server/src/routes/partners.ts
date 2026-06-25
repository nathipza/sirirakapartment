import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, partnersTable } from "@workspace/db";
import { requireAdmin } from "../middleware/requireAdmin";
import { sendPartnerWelcomeEmail } from "../lib/email";
import { logger } from "../lib/logger";

export const partnersRouter: IRouter = Router();

function fmt(p: typeof partnersTable.$inferSelect) {
  return {
    ...p,
    startDate: p.startDate ?? null,
    endDate: p.endDate ?? null,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
  };
}

partnersRouter.get("/admin/partners", requireAdmin, async (req, res): Promise<void> => {
  try {
    const partners = await db.select().from(partnersTable).orderBy(partnersTable.createdAt);
    res.json({ partners: partners.map(fmt) });
  } catch (err) {
    req.log.error({ err }, "Error listing partners");
    res.status(500).json({ error: "Internal server error" });
  }
});

partnersRouter.post("/admin/partners", requireAdmin, async (req, res): Promise<void> => {
  const d = req.body;
  if (!d.fullName?.trim()) { res.status(400).json({ error: "กรุณากรอกชื่อและนามสกุล" }); return; }
  if (!d.nickname?.trim()) { res.status(400).json({ error: "กรุณากรอกชื่อเล่น" }); return; }
  if (!d.position?.trim()) { res.status(400).json({ error: "กรุณากรอกข้อมูล" }); return; }
  if (!d.phone?.trim()) { res.status(400).json({ error: "กรุณากรอกเบอร์โทรศัพท์" }); return; }
  try {
    const [partner] = await db.insert(partnersTable).values({
      fullName: d.fullName,
      nickname: d.nickname,
      idCardNumber: d.idCardNumber ?? null,
      position: d.position,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      phone: d.phone,
      lineId: d.lineId ?? null,
      email: d.email ?? null,
      buildingA: d.buildingA ?? false,
      buildingB: d.buildingB ?? false,
      salaryA: d.salaryA ?? null,
      salaryB: d.salaryB ?? null,
      payDayA: d.payDayA ?? null,
      payDayB: d.payDayB ?? null,
      idCardImagePath: d.idCardImagePath ?? null,
      houseRegistrationImagePath: d.houseRegistrationImagePath ?? null,
      paymentChannel: d.paymentChannel ?? null,
      bankName: d.bankName ?? null,
      bankAccount: d.bankAccount ?? null,
      trueMoneyNumber: d.trueMoneyNumber ?? null,
    }).returning();
    if (!partner) { res.status(500).json({ error: "Failed to create partner" }); return; }
    if (partner.email) {
      req.log.info({ id: partner.id, email: partner.email }, "Sending welcome email to partner");
      sendPartnerWelcomeEmail({
        fullName: partner.fullName,
        nickname: partner.nickname,
        position: partner.position,
        email: partner.email,
        buildingA: partner.buildingA,
        buildingB: partner.buildingB,
      }).catch((err) => logger.error({ err }, "Partner welcome email failed"));
    } else {
      req.log.info({ id: partner.id }, "No email set — skipping partner welcome email");
    }
    res.status(201).json(fmt(partner));
  } catch (err) {
    req.log.error({ err }, "Error creating partner");
    res.status(500).json({ error: "Internal server error" });
  }
});

partnersRouter.get("/admin/partners/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [partner] = await db.select().from(partnersTable).where(eq(partnersTable.id, id));
    if (!partner) { res.status(404).json({ error: "Not found" }); return; }
    res.json(fmt(partner));
  } catch (err) {
    req.log.error({ err }, "Error getting partner");
    res.status(500).json({ error: "Internal server error" });
  }
});

partnersRouter.put("/admin/partners/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const d = req.body;
  if (!d.fullName?.trim()) { res.status(400).json({ error: "กรุณากรอกชื่อและนามสกุล" }); return; }
  if (!d.nickname?.trim()) { res.status(400).json({ error: "กรุณากรอกชื่อเล่น" }); return; }
  if (!d.position?.trim()) { res.status(400).json({ error: "กรุณากรอกข้อมูล" }); return; }
  if (!d.phone?.trim()) { res.status(400).json({ error: "กรุณากรอกเบอร์โทรศัพท์" }); return; }
  try {
    const [existing] = await db.select().from(partnersTable).where(eq(partnersTable.id, id));
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }
    const [partner] = await db.update(partnersTable).set({
      fullName: d.fullName,
      nickname: d.nickname,
      idCardNumber: d.idCardNumber ?? null,
      position: d.position,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      phone: d.phone,
      lineId: d.lineId ?? null,
      email: d.email ?? null,
      buildingA: d.buildingA ?? false,
      buildingB: d.buildingB ?? false,
      salaryA: d.salaryA ?? null,
      salaryB: d.salaryB ?? null,
      payDayA: d.payDayA ?? null,
      payDayB: d.payDayB ?? null,
      idCardImagePath: d.idCardImagePath ?? null,
      houseRegistrationImagePath: d.houseRegistrationImagePath ?? null,
      paymentChannel: d.paymentChannel ?? null,
      bankName: d.bankName ?? null,
      bankAccount: d.bankAccount ?? null,
      trueMoneyNumber: d.trueMoneyNumber ?? null,
    }).where(eq(partnersTable.id, id)).returning();
    if (!partner) { res.status(404).json({ error: "Not found" }); return; }
    res.json(fmt(partner));
  } catch (err) {
    req.log.error({ err }, "Error updating partner");
    res.status(500).json({ error: "Internal server error" });
  }
});

partnersRouter.delete("/admin/partners/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [deleted] = await db.delete(partnersTable).where(eq(partnersTable.id, id)).returning({ id: partnersTable.id });
    if (!deleted) { res.status(404).json({ error: "Not found" }); return; }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting partner");
    res.status(500).json({ error: "Internal server error" });
  }
});
