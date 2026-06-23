import { Router, type IRouter } from "express";
import { db, rentPaymentsTable, tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateRentPaymentBody } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import nodemailer from "nodemailer";

const ADMIN_EMAIL = "sirirakapartment.songkhla@gmail.com";
const BRAND = "Sirirak Apartment Songkhla";

const THAI_MONTHS: Record<string, string> = {
  "01": "มกราคม", "02": "กุมภาพันธ์", "03": "มีนาคม",
  "04": "เมษายน", "05": "พฤษภาคม", "06": "มิถุนายน",
  "07": "กรกฎาคม", "08": "สิงหาคม", "09": "กันยายน",
  "10": "ตุลาคม", "11": "พฤศจิกายน", "12": "ธันวาคม",
};

function formatMonths(months: string): string {
  try {
    const arr: Array<{ month: string; year: string }> = JSON.parse(months);
    return arr.map(({ month, year }) => `${THAI_MONTHS[month] ?? month} ${year}`).join(", ");
  } catch {
    return months;
  }
}

function createTransporter() {
  const host = process.env["SMTP_HOST"];
  const port = process.env["SMTP_PORT"] ? parseInt(process.env["SMTP_PORT"], 10) : 587;
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
}

function getBaseUrl(): string {
  return process.env["REPLIT_DOMAINS"]
    ? `https://${process.env["REPLIT_DOMAINS"].split(",")[0]}`
    : "http://localhost";
}

async function sendRentPaymentEmail(payment: {
  name: string; phone: string; building: string; roomNumber: string;
  months: string; transferTime: string; slipPaths: string; createdAt: Date;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) { logger.warn("SMTP not configured — skipping rent payment email"); return; }

  const baseUrl = getBaseUrl();
  const monthsFormatted = formatMonths(payment.months);

  let slipLinksHtml = "";
  try {
    const paths: string[] = JSON.parse(payment.slipPaths);
    slipLinksHtml = paths
      .map((p, i) => `<a href="${baseUrl}/api/storage/objects${p}" style="color:#1d4ed8;">สลิปที่ ${i + 1}</a>`)
      .join(" | ");
  } catch { /* ignore */ }

  const html = `
    <div style="font-family:sans-serif;max-width:640px;margin:0 auto;">
      <h2 style="color:#1d4ed8;">[ชำระค่าเช่า] ${BRAND}</h2>
      <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px;">
        <tr style="background:#f0f4ff;"><td colspan="2"><b>💰 ข้อมูลการชำระค่าเช่า</b></td></tr>
        <tr><td><b>ชื่อ-นามสกุล</b></td><td>${payment.name}</td></tr>
        <tr><td><b>เบอร์โทรศัพท์</b></td><td>${payment.phone}</td></tr>
        <tr><td><b>ตึก</b></td><td>ตึก ${payment.building}</td></tr>
        <tr><td><b>ห้อง</b></td><td>${payment.roomNumber}</td></tr>
        <tr><td><b>เดือนที่ชำระ</b></td><td>${monthsFormatted}</td></tr>
        <tr><td><b>เวลาโอน</b></td><td>${payment.transferTime} น.</td></tr>
        <tr><td><b>วันที่ส่งข้อมูล</b></td><td>${new Date(payment.createdAt).toLocaleString("th-TH")}</td></tr>
        ${slipLinksHtml ? `<tr style="background:#f0f4ff;"><td colspan="2"><b>📎 สลิปการโอนเงิน</b></td></tr><tr><td colspan="2">${slipLinksHtml}</td></tr>` : ""}
      </table>
      <p style="margin-top:16px;color:#dc2626;font-weight:bold;">
        ⚠️ ลูกค้าเก่าชำระเงินค่าเช่าห้องผ่านระบบอัตโนมัติแล้ว เพื่อความไม่ประมาทกรุณาตรวจสอบข้อมูลการโอนเงินของลูกค้าทุกครั้ง
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: ADMIN_EMAIL,
      subject: `[ชำระค่าเช่า] ${payment.name} — ตึก ${payment.building} ห้อง ${payment.roomNumber}`,
      html,
    });
    logger.info({ to: ADMIN_EMAIL }, "Rent payment notification email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send rent payment email");
  }
}

export const rentPaymentsPublicRouter: IRouter = Router();
export const rentPaymentsAdminRouter: IRouter = Router();

rentPaymentsPublicRouter.post("/rent-payments", async (req, res): Promise<void> => {
  const parsed = CreateRentPaymentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  try {
    // Backend validation: verify tenant name is confirmed
    const confirmedTenants = await db
      .select({ firstName: tenantsTable.firstName, lastName: tenantsTable.lastName })
      .from(tenantsTable)
      .where(eq(tenantsTable.paymentStatus, "confirmed"));

    const normalizedName = data.name.trim().replace(/\s+/g, " ").toLowerCase();
    const isVerified = confirmedTenants.some((t) => {
      const fullName = `${t.firstName} ${t.lastName}`.replace(/\s+/g, " ").toLowerCase();
      return fullName === normalizedName;
    });

    if (!isVerified) {
      res.status(403).json({ error: "ไม่พบรายชื่อผู้เช่าในระบบ หรือสถานะผู้เช่าไม่ได้รับการอนุมัติ" });
      return;
    }

    const [payment] = await db
      .insert(rentPaymentsTable)
      .values({
        name: data.name,
        phone: data.phone,
        building: data.building,
        roomNumber: data.roomNumber,
        months: data.months,
        transferTime: data.transferTime,
        slipPaths: data.slipPaths ?? "[]",
      })
      .returning();

    if (!payment) {
      res.status(500).json({ error: "Failed to save rent payment" });
      return;
    }

    sendRentPaymentEmail(payment).catch((err) =>
      logger.error({ err }, "Rent payment email failed"),
    );

    res.status(201).json({
      ...payment,
      createdAt: payment.createdAt instanceof Date
        ? payment.createdAt.toISOString()
        : String(payment.createdAt),
    });
  } catch (err) {
    req.log.error({ err }, "Error saving rent payment");
    res.status(500).json({ error: "Internal server error" });
  }
});

rentPaymentsAdminRouter.get("/rent-payments", async (req, res): Promise<void> => {
  try {
    const building = typeof req.query["building"] === "string" ? req.query["building"] : undefined;
    const rows = building
      ? await db.select().from(rentPaymentsTable).where(eq(rentPaymentsTable.building, building)).orderBy(rentPaymentsTable.createdAt)
      : await db.select().from(rentPaymentsTable).orderBy(rentPaymentsTable.createdAt);

    res.json(rows.map((r) => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    })));
  } catch (err) {
    req.log.error({ err }, "Error fetching rent payments");
    res.status(500).json({ error: "Internal server error" });
  }
});

rentPaymentsAdminRouter.put("/rent-payments/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "", 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = CreateRentPaymentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  try {
    const [updated] = await db
      .update(rentPaymentsTable)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone,
        building: parsed.data.building,
        roomNumber: parsed.data.roomNumber,
        months: parsed.data.months,
        transferTime: parsed.data.transferTime,
        slipPaths: parsed.data.slipPaths ?? "[]",
      })
      .where(eq(rentPaymentsTable.id, id))
      .returning();
    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ ...updated, createdAt: updated.createdAt instanceof Date ? updated.createdAt.toISOString() : String(updated.createdAt) });
  } catch (err) {
    req.log.error({ err }, "Error updating rent payment");
    res.status(500).json({ error: "Internal server error" });
  }
});

rentPaymentsAdminRouter.delete("/rent-payments/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "", 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const deleted = await db.delete(rentPaymentsTable).where(eq(rentPaymentsTable.id, id)).returning();
    if (deleted.length === 0) { res.status(404).json({ error: "Not found" }); return; }
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Error deleting rent payment");
    res.status(500).json({ error: "Internal server error" });
  }
});
