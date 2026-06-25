import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, employeesTable } from "@workspace/db";
import { CreateEmployeeBody, UpdateEmployeeBody, GetEmployeeParams, DeleteEmployeeParams } from "@workspace/api-zod";
import { sendEmployeeWelcomeEmail, sendManagerWelcomeEmail } from "../lib/email";
import { logger } from "../lib/logger";
import { requireAdmin } from "../middleware/requireAdmin";
import bcrypt from "bcryptjs";

export const employeesRouter: IRouter = Router();

function fmt(e: typeof employeesTable.$inferSelect) {
  const { loginPassword, ...rest } = e;
  return {
    ...rest,
    startDate: e.startDate ?? null,
    endDate: e.endDate ?? null,
    hasLoginPassword: !!loginPassword,
    createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : String(e.createdAt),
  };
}

employeesRouter.get("/admin/employees", requireAdmin, async (req, res): Promise<void> => {
  try {
    const manager = req.manager!;
    let employees = await db.select().from(employeesTable).orderBy(employeesTable.createdAt);

    res.json({ employees: employees.map(fmt) });
  } catch (err) {
    req.log.error({ err }, "Error listing employees");
    res.status(500).json({ error: "Internal server error" });
  }
});

employeesRouter.post("/admin/employees", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const manager = req.manager!;

  if (d.isManager && !manager.isSuperAdmin) {
    res.status(403).json({ error: "คุณไม่มีสิทธิ์เพิ่มผู้บริหารในระบบ" });
    return;
  }

  try {
    let hashedPassword: string | null = null;
    if (d.loginPassword) {
      hashedPassword = await bcrypt.hash(d.loginPassword, 10);
    }

    const [employee] = await db.insert(employeesTable).values({
      fullName: d.fullName,
      nickname: d.nickname,
      idCardNumber: d.idCardNumber ?? null,
      position: d.position,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      phone: d.phone,
      lineId: d.lineId ?? null,
      email: d.email ?? null,
      buildingA: d.buildingA,
      buildingB: d.buildingB,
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
      isManager: d.isManager ?? false,
      loginPassword: hashedPassword,
    }).returning();
    if (!employee) { res.status(500).json({ error: "Failed to create employee" }); return; }
    if (employee.email) {
      req.log.info({ id: employee.id, email: employee.email, isManager: d.isManager }, "Sending welcome email to employee");
      if (d.isManager) {
        sendManagerWelcomeEmail({
          fullName: employee.fullName,
          nickname: employee.nickname,
          position: employee.position,
          email: employee.email,
          buildingA: employee.buildingA,
          buildingB: employee.buildingB,
        }).catch((err) => logger.error({ err }, "Manager welcome email failed"));
      } else {
        sendEmployeeWelcomeEmail({
          fullName: employee.fullName,
          nickname: employee.nickname,
          position: employee.position,
          email: employee.email,
        }).catch((err) => logger.error({ err }, "Employee welcome email failed"));
      }
    } else {
      req.log.info({ id: employee.id }, "No email set — skipping welcome email");
    }
    res.status(201).json(fmt(employee));
  } catch (err) {
    req.log.error({ err }, "Error creating employee");
    res.status(500).json({ error: "Internal server error" });
  }
});

employeesRouter.post("/admin/employees/:id/send-welcome-email", requireAdmin, async (req, res): Promise<void> => {
  const parsed = GetEmployeeParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, parsed.data.id));
    if (!employee) { res.status(404).json({ error: "Not found" }); return; }
    if (!employee.email) {
      res.json({ message: "ไม่ได้ตั้งค่า Email — ข้ามการส่ง" });
      return;
    }
    req.log.info({ id: employee.id, email: employee.email, isManager: employee.isManager }, "Resending welcome email");
    if (employee.isManager) {
      await sendManagerWelcomeEmail({
        fullName: employee.fullName,
        nickname: employee.nickname,
        position: employee.position,
        email: employee.email,
        buildingA: employee.buildingA,
        buildingB: employee.buildingB,
      });
    } else {
      await sendEmployeeWelcomeEmail({
        fullName: employee.fullName,
        nickname: employee.nickname,
        position: employee.position,
        email: employee.email,
      });
    }
    res.json({ message: `ส่งอีเมลต้อนรับไปยัง ${employee.email} เรียบร้อยแล้ว` });
  } catch (err) {
    req.log.error({ err }, "Error resending welcome email");
    res.status(500).json({ error: "ส่งอีเมลไม่สำเร็จ" });
  }
});

employeesRouter.get("/admin/employees/:id", requireAdmin, async (req, res): Promise<void> => {
  const parsed = GetEmployeeParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }
  const manager = req.manager!;
  try {
    const [employee] = await db.select().from(employeesTable).where(eq(employeesTable.id, parsed.data.id));
    if (!employee) { res.status(404).json({ error: "Not found" }); return; }

    if (employee.isManager && !manager.isSuperAdmin && employee.id !== manager.id) {
      res.status(403).json({ error: "คุณไม่มีสิทธิ์เข้าถึงหรือแก้ไขข้อมูลของผู้บริหารท่านนี้" });
      return;
    }

    res.json(fmt(employee));
  } catch (err) {
    req.log.error({ err }, "Error getting employee");
    res.status(500).json({ error: "Internal server error" });
  }
});

employeesRouter.put("/admin/employees/:id", requireAdmin, async (req, res): Promise<void> => {
  const idParsed = GetEmployeeParams.safeParse({ id: Number(req.params.id) });
  if (!idParsed.success) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;
  const manager = req.manager!;

  try {
    const [existing] = await db.select().from(employeesTable).where(eq(employeesTable.id, idParsed.data.id));
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }

    if (existing.isManager && !manager.isSuperAdmin && existing.id !== manager.id) {
      res.status(403).json({ error: "คุณไม่มีสิทธิ์เข้าถึงหรือแก้ไขข้อมูลของผู้บริหารท่านนี้" });
      return;
    }

    const updateData: Partial<typeof employeesTable.$inferInsert> = {
      fullName: d.fullName,
      nickname: d.nickname,
      idCardNumber: d.idCardNumber ?? null,
      position: d.position,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      phone: d.phone,
      lineId: d.lineId ?? null,
      email: d.email ?? null,
      buildingA: d.buildingA,
      buildingB: d.buildingB,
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
      isManager: d.isManager ?? false,
    };

    if (d.loginPassword) {
      updateData.loginPassword = await bcrypt.hash(d.loginPassword, 10);
    }

    const [employee] = await db.update(employeesTable).set(updateData).where(eq(employeesTable.id, idParsed.data.id)).returning();
    if (!employee) { res.status(404).json({ error: "Not found" }); return; }
    res.json(fmt(employee));
  } catch (err) {
    req.log.error({ err }, "Error updating employee");
    res.status(500).json({ error: "Internal server error" });
  }
});

employeesRouter.delete("/admin/employees/:id", requireAdmin, async (req, res): Promise<void> => {
  const parsed = DeleteEmployeeParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }
  const manager = req.manager!;
  try {
    const [existing] = await db.select().from(employeesTable).where(eq(employeesTable.id, parsed.data.id));
    if (!existing) { res.status(404).json({ error: "Not found" }); return; }

    if (existing.isManager && !manager.isSuperAdmin) {
      res.status(403).json({ error: "คุณไม่มีสิทธิ์ลบบัญชีผู้บริหาร" });
      return;
    }

    const [deleted] = await db.delete(employeesTable).where(eq(employeesTable.id, parsed.data.id)).returning({ id: employeesTable.id });
    if (!deleted) { res.status(404).json({ error: "Not found" }); return; }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting employee");
    res.status(500).json({ error: "Internal server error" });
  }
});
