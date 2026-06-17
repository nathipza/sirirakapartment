import nodemailer from "nodemailer";
import { logger } from "./logger";

const ADMIN_EMAIL = "sirirakapartment.songkhla@gmail.com";

function createTransporter() {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpHost || !smtpUser || !smtpPass) {
    return null;
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });
}

export async function sendAdminNotificationEmail(tenant: {
  firstName: string;
  lastName: string;
  prefix: string;
  phone: string;
  email: string;
  building: string;
  roomNumber: string;
  moveInDate: string;
  rentalDuration: string;
  addressHouseNumber: string;
  addressDistrict: string;
  addressProvince: string;
  addressCountry: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  idCardNumber: string;
  nationality: string;
  birthDate: string;
  createdAt: Date | string;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  passportImagePath?: string | null;
  depositSlipPath?: string | null;
  rentSlipPath?: string | null;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping admin notification email");
    return;
  }

  const baseUrl = process.env.REPLIT_DOMAINS
    ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
    : "http://localhost";

  const docLinks = [
    tenant.idCardImagePath ? `<a href="${baseUrl}/api/storage${tenant.idCardImagePath}">บัตรประชาชน</a>` : null,
    tenant.houseRegistrationImagePath ? `<a href="${baseUrl}/api/storage${tenant.houseRegistrationImagePath}">ทะเบียนบ้าน</a>` : null,
    tenant.passportImagePath ? `<a href="${baseUrl}/api/storage${tenant.passportImagePath}">หนังสือเดินทาง</a>` : null,
    tenant.depositSlipPath ? `<a href="${baseUrl}/api/storage${tenant.depositSlipPath}">สลิปเงินมัดจำ</a>` : null,
    tenant.rentSlipPath ? `<a href="${baseUrl}/api/storage${tenant.rentSlipPath}">สลิปค่าเช่า</a>` : null,
  ].filter(Boolean).join(" | ");

  const html = `
    <h2>[New Tenant Registration] Sirirak Apartment Songkhla</h2>
    <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-family:sans-serif;">
      <tr><td><b>วันที่ลงทะเบียน</b></td><td>${new Date(tenant.createdAt).toLocaleString("th-TH")}</td></tr>
      <tr><td><b>ชื่อผู้เช่า</b></td><td>${tenant.prefix}${tenant.firstName} ${tenant.lastName}</td></tr>
      <tr><td><b>เลขบัตรประชาชน/หนังสือเดินทาง</b></td><td>${tenant.idCardNumber}</td></tr>
      <tr><td><b>สัญชาติ</b></td><td>${tenant.nationality}</td></tr>
      <tr><td><b>วันเกิด</b></td><td>${tenant.birthDate}</td></tr>
      <tr><td><b>เบอร์โทรศัพท์</b></td><td>${tenant.phone}</td></tr>
      <tr><td><b>อีเมล</b></td><td>${tenant.email}</td></tr>
      <tr><td><b>ที่อยู่</b></td><td>${tenant.addressHouseNumber} อ.${tenant.addressDistrict} จ.${tenant.addressProvince} ${tenant.addressCountry}</td></tr>
      <tr><td><b>ผู้ติดต่อฉุกเฉิน</b></td><td>${tenant.emergencyContactName} (${tenant.emergencyContactRelation}) ${tenant.emergencyContactPhone}</td></tr>
      <tr><td><b>อาคาร/ห้อง</b></td><td>${tenant.building} ห้อง ${tenant.roomNumber}</td></tr>
      <tr><td><b>วันที่เข้าอยู่</b></td><td>${tenant.moveInDate}</td></tr>
      <tr><td><b>ระยะเวลา</b></td><td>${tenant.rentalDuration}</td></tr>
      <tr><td><b>เอกสารแนบ</b></td><td>${docLinks || "ไม่มี"}</td></tr>
    </table>
    <p>กรุณาเข้าสู่ระบบหลังบ้านเพื่อตรวจสอบและยืนยันการลงทะเบียน</p>
  `;

  try {
    await transporter.sendMail({
      from: `"Sirirak Apartment Songkhla" <${process.env.SMTP_USER}>`,
      to: ADMIN_EMAIL,
      subject: "[New Tenant Registration] Sirirak Apartment Songkhla",
      html,
    });
    logger.info({ to: ADMIN_EMAIL }, "Admin notification email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send admin notification email");
  }
}

export async function sendTenantConfirmationEmail(tenant: {
  prefix: string;
  firstName: string;
  lastName: string;
  email: string;
  building: string;
  roomNumber: string;
  moveInDate: string;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping tenant confirmation email");
    return;
  }

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      <h2 style="color:#1d4ed8;">Sirirak Apartment Songkhla</h2>
      <p>เรียน คุณ ${tenant.prefix}${tenant.firstName} ${tenant.lastName}</p>
      <p>ทาง <strong>Sirirak Apartment Songkhla</strong> ได้รับข้อมูลการลงทะเบียนของท่านเรียบร้อยแล้ว</p>
      <div style="background:#f0f4ff;border-left:4px solid #1d4ed8;padding:16px;margin:16px 0;">
        <p><b>อาคาร:</b> ${tenant.building}</p>
        <p><b>หมายเลขห้อง:</b> ${tenant.roomNumber}</p>
        <p><b>วันที่เข้าอยู่:</b> ${tenant.moveInDate}</p>
      </div>
      <p>เจ้าหน้าที่จะตรวจสอบข้อมูล เอกสาร และสลิปการชำระเงินก่อนทำการยืนยันสิทธิ์เข้าพัก</p>
      <p><b>หากมีข้อสงสัย กรุณาติดต่อ:</b></p>
      <ul>
        <li>📞 093-5847570 (คุณเบส)</li>
        <li>📞 082-8253916 (คุณนพ)</li>
        <li>Facebook: <a href="https://facebook.com/BBESTSUNANTHA">https://facebook.com/BBESTSUNANTHA</a></li>
        <li>Email: <a href="mailto:sirirakapartment.songkhla@gmail.com">sirirakapartment.songkhla@gmail.com</a></li>
      </ul>
      <p>ขอบคุณที่ใช้บริการ <strong>Sirirak Apartment Songkhla</strong></p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"Sirirak Apartment Songkhla" <${process.env.SMTP_USER}>`,
      to: tenant.email,
      subject: "ยืนยันการลงทะเบียนเข้าพัก Sirirak Apartment Songkhla",
      html,
    });
    logger.info({ to: tenant.email }, "Tenant confirmation email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send tenant confirmation email");
  }
}
