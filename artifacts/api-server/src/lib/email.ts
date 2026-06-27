import nodemailer from "nodemailer";
import { logger } from "./logger";

const ADMIN_EMAIL = "sirirakapartment.songkhla@gmail.com";
const BRAND = "Sirirak Apartment Songkhla";
const TAGLINE = "ศิริรักษ์ อพาร์ทเม้นท์ หอพักนักศึกษาราคาประหยัด";

function createTransporter() {
  const smtpHost = process.env["SMTP_HOST"];
  const smtpPort = process.env["SMTP_PORT"] ? parseInt(process.env["SMTP_PORT"], 10) : 587;
  const smtpUser = process.env["SMTP_USER"];
  const smtpPass = process.env["SMTP_PASS"];

  if (!smtpHost || !smtpUser || !smtpPass) {
    return null;
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
}

function checkBox(val: boolean) {
  return val ? "✅ ยืนยันแล้ว" : "❌ ยังไม่ยืนยัน";
}

function getBaseUrl(): string {
  return process.env["REPLIT_DOMAINS"]
    ? `https://${process.env["REPLIT_DOMAINS"].split(",")[0]}`
    : "http://localhost";
}

function coverImageHtml(baseUrl: string): string {
  return `
    <div style="margin-bottom:20px;text-align:center;">
      <img src="${baseUrl}/cover.jpeg" alt="${BRAND}" style="max-width:100%;height:auto;border-radius:8px;display:block;margin:0 auto;" />
    </div>
  `;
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
  smoking: boolean;
  consentPrivacy: boolean;
  consentRentalAgreement: boolean;
  consentRefundPolicy: boolean;
  consentRules: boolean;
  createdAt: Date | string;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  passportImagePath?: string | null;
  carRegistrationImagePath?: string | null;
  motorcycleRegistrationImagePath?: string | null;
  depositSlipPath?: string | null;
  rentSlipPath?: string | null;
  paymentDepositAmount?: string | null;
  paymentAdvanceAmount?: string | null;
  paymentRentAmount?: string | null;
  paymentOtherAmount?: string | null;
  depositSlipPaths?: string | null;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping admin notification email");
    return;
  }

  const baseUrl = getBaseUrl();

  const slipLinks: string[] = [];
  if (tenant.depositSlipPaths) {
    try {
      const paths: string[] = JSON.parse(tenant.depositSlipPaths);
      paths.forEach((p, i) => slipLinks.push(`<a href="${baseUrl}/api/storage${p}">สลิปที่ ${i + 1}</a>`));
    } catch { /* ignore */ }
  }
  if (tenant.depositSlipPath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.depositSlipPath}">สลิปการโอนเงิน</a>`);
  if (tenant.rentSlipPath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.rentSlipPath}">สลิปค่าเช่า</a>`);
  if (tenant.idCardImagePath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.idCardImagePath}">บัตรประชาชน</a>`);
  if (tenant.houseRegistrationImagePath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.houseRegistrationImagePath}">ทะเบียนบ้าน</a>`);
  if (tenant.passportImagePath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.passportImagePath}">หนังสือเดินทาง</a>`);
  if (tenant.carRegistrationImagePath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.carRegistrationImagePath}">ทะเบียนรถยนต์</a>`);
  if (tenant.motorcycleRegistrationImagePath) slipLinks.push(`<a href="${baseUrl}/api/storage${tenant.motorcycleRegistrationImagePath}">ทะเบียนรถจักรยานยนต์</a>`);
  const docLinks = slipLinks.join(" | ");

  const paymentRows = [
    tenant.paymentDepositAmount ? `<tr><td><b>ค่าประกัน</b></td><td>${Number(tenant.paymentDepositAmount).toLocaleString("th-TH")} บาท</td></tr>` : "",
    tenant.paymentAdvanceAmount ? `<tr><td><b>ค่าล่วงหน้า</b></td><td>${Number(tenant.paymentAdvanceAmount).toLocaleString("th-TH")} บาท</td></tr>` : "",
    tenant.paymentRentAmount ? `<tr><td><b>ค่าเช่า</b></td><td>${Number(tenant.paymentRentAmount).toLocaleString("th-TH")} บาท</td></tr>` : "",
    tenant.paymentOtherAmount ? `<tr><td><b>ค่าอื่นๆ</b></td><td>${Number(tenant.paymentOtherAmount).toLocaleString("th-TH")} บาท</td></tr>` : "",
  ].filter(Boolean).join("");

  const html = `
    <div style="font-family:sans-serif;max-width:640px;margin:0 auto;">
      <h2 style="color:#1d4ed8;">[ลงทะเบียนใหม่] ${BRAND}</h2>
      <p style="color:#666;">${TAGLINE}</p>
      <table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px;">
        <tr style="background:#f0f4ff;"><td colspan="2"><b>📋 ข้อมูลส่วนตัว</b></td></tr>
        <tr><td><b>วันที่ลงทะเบียน</b></td><td>${new Date(tenant.createdAt).toLocaleString("th-TH")}</td></tr>
        <tr><td><b>ชื่อผู้เช่า</b></td><td>${tenant.prefix}${tenant.firstName} ${tenant.lastName}</td></tr>
        <tr><td><b>เลขบัตรประชาชน/หนังสือเดินทาง</b></td><td>${tenant.idCardNumber}</td></tr>
        <tr><td><b>สัญชาติ</b></td><td>${tenant.nationality}</td></tr>
        <tr><td><b>วันเกิด</b></td><td>${tenant.birthDate}</td></tr>
        <tr><td><b>เบอร์โทรศัพท์</b></td><td>${tenant.phone}</td></tr>
        <tr><td><b>อีเมล</b></td><td>${tenant.email}</td></tr>
        <tr><td><b>ที่อยู่</b></td><td>${tenant.addressHouseNumber} อ.${tenant.addressDistrict} จ.${tenant.addressProvince} ${tenant.addressCountry}</td></tr>
        <tr><td><b>ผู้ติดต่อฉุกเฉิน</b></td><td>${tenant.emergencyContactName} (${tenant.emergencyContactRelation}) ${tenant.emergencyContactPhone}</td></tr>
        <tr style="background:#f0f4ff;"><td colspan="2"><b>🏠 ข้อมูลการเช่า</b></td></tr>
        <tr><td><b>อาคาร/ห้อง</b></td><td>${tenant.building} ห้อง ${tenant.roomNumber}</td></tr>
        <tr><td><b>วันที่เข้าอยู่</b></td><td>${tenant.moveInDate}</td></tr>
        <tr><td><b>ระยะเวลา</b></td><td>${tenant.rentalDuration}</td></tr>
        <tr><td><b>สูบบุหรี่</b></td><td>${tenant.smoking ? "🚬 ใช่" : "✅ ไม่สูบบุหรี่"}</td></tr>
        ${paymentRows ? `<tr style="background:#f0f4ff;"><td colspan="2"><b>💳 ยอดชำระเงิน</b></td></tr>${paymentRows}` : ""}
        <tr style="background:#f0f4ff;"><td colspan="2"><b>✅ การยินยอม</b></td></tr>
        <tr><td><b>ยินยอมเก็บข้อมูลส่วนบุคคล</b></td><td>${checkBox(tenant.consentPrivacy)}</td></tr>
        <tr><td><b>ยอมรับข้อตกลงการเช่า</b></td><td>${checkBox(tenant.consentRentalAgreement)}</td></tr>
        <tr><td><b>ยอมรับเงื่อนไขการคืนเงิน</b></td><td>${checkBox(tenant.consentRefundPolicy)}</td></tr>
        <tr><td><b>ยอมรับกฎระเบียบหอพัก</b></td><td>${checkBox(tenant.consentRules)}</td></tr>
        <tr style="background:#f0f4ff;"><td colspan="2"><b>📎 เอกสารแนบ</b></td></tr>
        <tr><td colspan="2">${docLinks || "ไม่มีเอกสาร"}</td></tr>
      </table>
      <p style="margin-top:16px;">กรุณาเข้าสู่ระบบหลังบ้านเพื่อตรวจสอบและยืนยันการลงทะเบียน</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: ADMIN_EMAIL,
      subject: `[ลงทะเบียนใหม่] ${tenant.prefix}${tenant.firstName} ${tenant.lastName} — ${BRAND}`,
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
  rentalDuration?: string;
  paymentDepositAmount?: string | null;
  paymentAdvanceAmount?: string | null;
  paymentRentAmount?: string | null;
  paymentOtherAmount?: string | null;
  depositSlipPaths?: string | null;
  depositSlipPath?: string | null;
  rentSlipPath?: string | null;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  passportImagePath?: string | null;
  carRegistrationImagePath?: string | null;
  motorcycleRegistrationImagePath?: string | null;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping tenant confirmation email");
    return;
  }

  const baseUrl = getBaseUrl();

  const paymentRows = [
    `<tr><td style="padding:6px 12px;color:#555;">ค่าประกัน</td><td style="padding:6px 12px;font-weight:bold;">${tenant.paymentDepositAmount ? `${Number(tenant.paymentDepositAmount).toLocaleString("th-TH")} บาท` : "-"}</td></tr>`,
    `<tr><td style="padding:6px 12px;color:#555;">ค่าล่วงหน้า</td><td style="padding:6px 12px;font-weight:bold;">${tenant.paymentAdvanceAmount ? `${Number(tenant.paymentAdvanceAmount).toLocaleString("th-TH")} บาท` : "-"}</td></tr>`,
    `<tr><td style="padding:6px 12px;color:#555;">ค่าเช่า</td><td style="padding:6px 12px;font-weight:bold;">${tenant.paymentRentAmount ? `${Number(tenant.paymentRentAmount).toLocaleString("th-TH")} บาท` : "-"}</td></tr>`,
    `<tr><td style="padding:6px 12px;color:#555;">ค่าอื่นๆ</td><td style="padding:6px 12px;font-weight:bold;">${tenant.paymentOtherAmount ? `${Number(tenant.paymentOtherAmount).toLocaleString("th-TH")} บาท` : "-"}</td></tr>`,
  ].join("");

  const docNames: string[] = [];
  if (tenant.depositSlipPaths) {
    try {
      const paths: string[] = JSON.parse(tenant.depositSlipPaths);
      paths.forEach((_, i) => docNames.push(`สลิปที่ ${i + 1}`));
    } catch { /* ignore */ }
  }
  if (tenant.depositSlipPath) docNames.push("สลิปการโอนเงิน");
  if (tenant.rentSlipPath) docNames.push("สลิปค่าเช่า");
  if (tenant.idCardImagePath) docNames.push("บัตรประชาชน");
  if (tenant.houseRegistrationImagePath) docNames.push("ทะเบียนบ้าน");
  if (tenant.passportImagePath) docNames.push("หนังสือเดินทาง");
  if (tenant.carRegistrationImagePath) docNames.push("ทะเบียนรถยนต์");
  if (tenant.motorcycleRegistrationImagePath) docNames.push("ทะเบียนรถจักรยานยนต์");

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;">${BRAND}</h2>
      <p style="color:#555;">${TAGLINE}</p>
      <p>เรียน คุณ${tenant.prefix}${tenant.firstName} ${tenant.lastName}</p>
      <p>ทาง <strong>${BRAND}</strong> ได้รับข้อมูลการลงทะเบียนของท่านเรียบร้อยแล้ว</p>
      <div style="background:#f0f4ff;border-left:4px solid #1d4ed8;padding:16px;margin:16px 0;border-radius:4px;">
        <p style="margin:4px 0;"><b>อาคาร:</b> ${tenant.building}</p>
        <p style="margin:4px 0;"><b>หมายเลขห้อง:</b> ${tenant.roomNumber}</p>
        <p style="margin:4px 0;"><b>วันที่เข้าอยู่:</b> ${tenant.moveInDate}</p>
        ${tenant.rentalDuration ? `<p style="margin:4px 0;"><b>ระยะเวลาเช่า:</b> ${tenant.rentalDuration}</p>` : ""}
      </div>
      <p style="font-weight:bold;margin-bottom:4px;">💳 ยอดชำระที่แจ้งไว้</p>
      <table style="border-collapse:collapse;width:100%;background:#f8fafc;border-radius:6px;overflow:hidden;font-size:14px;margin-bottom:16px;">
        ${paymentRows}
      </table>
      ${docNames.length > 0 ? `<p style="font-weight:bold;margin-bottom:4px;">📎 เอกสารที่อัปโหลด</p><p style="color:#555;font-size:14px;">${docNames.join(", ")}</p>` : ""}
      <p>เจ้าหน้าที่จะตรวจสอบข้อมูล เอกสาร และสลิปการชำระเงินก่อนทำการยืนยันสิทธิ์เข้าพัก</p>
      <p><b>หากมีข้อสงสัย กรุณาติดต่อ:</b></p>
      <ul>
        <li>📞 093-7363396 (คุณเบส)</li>
        <li>📞 082-8253916 (คุณนพ)</li>
        <li>Email: <a href="mailto:${ADMIN_EMAIL}">${ADMIN_EMAIL}</a></li>
      </ul>
      <p>ขอบคุณที่ใช้บริการ <strong>${BRAND}</strong></p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: tenant.email,
      subject: `ยืนยันการลงทะเบียนเข้าพัก ${BRAND}`,
      html,
    });
    logger.info({ to: tenant.email }, "Tenant confirmation email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send tenant confirmation email");
  }
}

export async function sendTenantApprovalEmail(tenant: {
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
    logger.warn("SMTP not configured — skipping approval email");
    return;
  }

  const baseUrl = getBaseUrl();

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#16a34a;">${BRAND}</h2>
      <p style="color:#555;">${TAGLINE}</p>
      <p>เรียน คุณ ${tenant.prefix}${tenant.firstName} ${tenant.lastName}</p>
      <div style="background:#f0fdf4;border-left:4px solid #16a34a;padding:16px;margin:16px 0;border-radius:4px;">
        <p style="margin:0 0 8px;font-size:16px;font-weight:bold;color:#16a34a;">✅ การลงทะเบียนได้รับการอนุมัติแล้ว</p>
        <p style="margin:4px 0;"><b>อาคาร:</b> ${tenant.building}</p>
        <p style="margin:4px 0;"><b>หมายเลขห้อง:</b> ${tenant.roomNumber}</p>
        <p style="margin:4px 0;"><b>วันที่เข้าอยู่:</b> ${tenant.moveInDate}</p>
      </div>
      <p>ทางหอพักได้ตรวจสอบเอกสารและการชำระเงินเรียบร้อยแล้ว ยินดีต้อนรับเข้าสู่ <strong>${BRAND}</strong> ครับ/ค่ะ</p>
      <p><b>หากมีข้อสงสัย กรุณาติดต่อ:</b></p>
      <ul>
        <li>📞 093-7363396 (คุณเบส)</li>
        <li>📞 082-8253916 (คุณนพ)</li>
        <li>Email: <a href="mailto:${ADMIN_EMAIL}">${ADMIN_EMAIL}</a></li>
      </ul>
      <p>ขอบคุณที่เลือกใช้บริการ <strong>${BRAND}</strong></p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: tenant.email,
      subject: `✅ อนุมัติการเข้าพัก ${BRAND}`,
      html,
    });
    logger.info({ to: tenant.email }, "Tenant approval email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send tenant approval email");
  }
}

export async function sendTenantRejectionEmail(tenant: {
  prefix: string;
  firstName: string;
  lastName: string;
  email: string;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping rejection email");
    return;
  }

  const baseUrl = getBaseUrl();

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;">${BRAND}</h2>
      <p style="color:#555;">${TAGLINE}</p>
      <p>เรียน คุณ ${tenant.prefix}${tenant.firstName} ${tenant.lastName}</p>
      <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:16px;margin:16px 0;border-radius:4px;">
        <p style="margin:0;font-size:15px;color:#dc2626;">❌ ขออภัย การลงทะเบียนของท่านยังไม่ผ่านการอนุมัติ</p>
      </div>
      <p>กรุณาติดต่อเจ้าหน้าที่เพื่อสอบถามรายละเอียดเพิ่มเติม</p>
      <p><b>ติดต่อ:</b></p>
      <ul>
        <li>📞 093-7363396 (คุณเบส)</li>
        <li>📞 082-8253916 (คุณนพ)</li>
        <li>Email: <a href="mailto:${ADMIN_EMAIL}">${ADMIN_EMAIL}</a></li>
      </ul>
      <p>ขอบคุณที่สนใจ <strong>${BRAND}</strong></p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: tenant.email,
      subject: `แจ้งผลการพิจารณาการลงทะเบียน ${BRAND}`,
      html,
    });
    logger.info({ to: tenant.email }, "Tenant rejection email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send tenant rejection email");
  }
}

export async function sendManagerWelcomeEmail(manager: {
  fullName: string;
  nickname: string;
  position: string;
  email: string;
  buildingA: boolean;
  buildingB: boolean;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping manager welcome email");
    return;
  }

  const baseUrl = getBaseUrl();
  const buildings = [manager.buildingA && "ตึก A", manager.buildingB && "ตึก B"].filter(Boolean).join(" และ ");

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;margin-top:8px;">${BRAND}</h2>
      <p style="color:#555;margin-top:0;">${TAGLINE}</p>

      <div style="background:#fefce8;border-left:4px solid #ca8a04;padding:20px;margin:20px 0;border-radius:6px;">
        <h3 style="margin:0 0 8px 0;color:#854d0e;font-size:18px;">🏆 ยินดีต้อนรับผู้บริหารสู่ Sirirak!</h3>
        <p style="margin:0;font-size:16px;color:#713f12;">
          เรียน คุณ<strong>${manager.fullName}</strong> (${manager.nickname})
        </p>
      </div>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        ทางทีมงาน <strong>${BRAND}</strong> มีความยินดีและเป็นเกียรติอย่างยิ่งที่ได้ต้อนรับคุณเข้าสู่ทีมผู้บริหารในตำแหน่ง
        <strong style="color:#1d4ed8;">${manager.position}</strong>
        ${buildings ? `สำหรับ <strong>${buildings}</strong>` : ""}
      </p>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        ทางหอพักมั่นใจว่าความสามารถและประสบการณ์ของคุณจะเป็นประโยชน์อย่างยิ่งต่อการพัฒนาและบริหารงานของเราให้ก้าวหน้าต่อไป
        ขอให้คุณมีความสุขและประสบความสำเร็จในหน้าที่ใหม่นี้ 🙏
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:20px 0;">
        <p style="margin:0 0 8px 0;font-weight:bold;color:#334155;">ติดต่อสำนักงาน</p>
        <p style="margin:4px 0;color:#555;">📞 093-7363396 (คุณเบส)</p>
        <p style="margin:4px 0;color:#555;">📞 082-8253916 (คุณนพ)</p>
        <p style="margin:4px 0;color:#555;">✉️ <a href="mailto:${ADMIN_EMAIL}" style="color:#1d4ed8;">${ADMIN_EMAIL}</a></p>
      </div>

      <p style="font-size:15px;color:#333;">ขอบคุณและยินดีต้อนรับสู่ครอบครัว Sirirak อีกครั้งครับ/ค่ะ 🎉</p>
      <p style="color:#888;font-size:13px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:16px;">
        อีเมลนี้ส่งโดยอัตโนมัติจากระบบ ${BRAND} — กรุณาอย่าตอบกลับอีเมลฉบับนี้โดยตรง
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: manager.email,
      subject: `ยินดีต้อนรับผู้บริหาร ${BRAND} 🏆`,
      html,
    });
    logger.info({ to: manager.email }, "Manager welcome email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send manager welcome email");
  }
}

export async function sendPartnerWelcomeEmail(partner: {
  fullName: string;
  nickname: string;
  position: string;
  email: string;
  buildingA: boolean;
  buildingB: boolean;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping partner welcome email");
    return;
  }

  const baseUrl = getBaseUrl();
  const buildings = [partner.buildingA && "ตึก A", partner.buildingB && "ตึก B"].filter(Boolean).join(" และ ");

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;margin-top:8px;">${BRAND}</h2>
      <p style="color:#555;margin-top:0;">${TAGLINE}</p>

      <div style="background:#f0fdf4;border-left:4px solid #16a34a;padding:20px;margin:20px 0;border-radius:6px;">
        <h3 style="margin:0 0 8px 0;color:#166534;font-size:18px;">🤝 ยินดีต้อนรับพาร์ตเนอร์คู่ใจของ Sirirak!</h3>
        <p style="margin:0;font-size:16px;color:#14532d;">
          เรียน คุณ<strong>${partner.fullName}</strong> (${partner.nickname})
        </p>
      </div>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        ทางทีมงาน <strong>${BRAND}</strong> มีความยินดีและเป็นเกียรติอย่างยิ่งที่ได้ร่วมเป็นพาร์ตเนอร์กับคุณ
        ในด้าน <strong style="color:#16a34a;">${partner.position}</strong>
        ${buildings ? `สำหรับ <strong>${buildings}</strong>` : ""}
      </p>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        เราเชื่อมั่นว่าความร่วมมือของเราจะเป็นประโยชน์ร่วมกันและช่วยยกระดับคุณภาพการให้บริการแก่ผู้พักอาศัยของเราให้ดียิ่งขึ้น
        ขอบคุณที่ไว้วางใจและเลือกร่วมงานกับ Sirirak 🙏
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:20px 0;">
        <p style="margin:0 0 8px 0;font-weight:bold;color:#334155;">ติดต่อสำนักงาน</p>
        <p style="margin:4px 0;color:#555;">📞 093-7363396 (คุณเบส)</p>
        <p style="margin:4px 0;color:#555;">📞 082-8253916 (คุณนพ)</p>
        <p style="margin:4px 0;color:#555;">✉️ <a href="mailto:${ADMIN_EMAIL}" style="color:#1d4ed8;">${ADMIN_EMAIL}</a></p>
      </div>

      <p style="font-size:15px;color:#333;">หากมีข้อสงสัยหรือต้องการนัดหมาย กรุณาติดต่อเราได้ตลอดเวลาครับ/ค่ะ 😊</p>
      <p style="color:#888;font-size:13px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:16px;">
        อีเมลนี้ส่งโดยอัตโนมัติจากระบบ ${BRAND} — กรุณาอย่าตอบกลับอีเมลฉบับนี้โดยตรง
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: partner.email,
      subject: `ยินดีต้อนรับพาร์ตเนอร์คู่ใจ ${BRAND} 🤝`,
      html,
    });
    logger.info({ to: partner.email }, "Partner welcome email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send partner welcome email");
  }
}

export async function sendEmployeeWelcomeEmail(employee: {
  fullName: string;
  nickname: string;
  position: string;
  email: string;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    logger.warn("SMTP not configured — skipping employee welcome email");
    return;
  }

  const baseUrl = getBaseUrl();

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;margin-top:8px;">${BRAND}</h2>
      <p style="color:#555;margin-top:0;">${TAGLINE}</p>

      <div style="background:#f0f9ff;border-left:4px solid #0ea5e9;padding:20px;margin:20px 0;border-radius:6px;">
        <h3 style="margin:0 0 8px 0;color:#0369a1;font-size:18px;">🎉 ยินดีต้อนรับสู่ครอบครัว Sirirak!</h3>
        <p style="margin:0;font-size:16px;color:#0c4a6e;">
          เรียน คุณ<strong>${employee.fullName}</strong> (${employee.nickname})
        </p>
      </div>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        ทางทีมงาน <strong>${BRAND}</strong> มีความยินดีเป็นอย่างยิ่งที่ได้ต้อนรับคุณเข้าสู่ทีมงานของเราในตำแหน่ง
        <strong style="color:#1d4ed8;">${employee.position}</strong>
      </p>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        เราหวังเป็นอย่างยิ่งว่าเราจะได้ร่วมงานกันอย่างราบรื่นและมีความสุข
        ขอให้คุณมีความสำเร็จและความก้าวหน้าในหน้าที่การงานตลอดไปนะครับ 😊
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:20px 0;">
        <p style="margin:0 0 8px 0;font-weight:bold;color:#334155;">ข้อมูลการติดต่อ</p>
        <p style="margin:4px 0;color:#555;">📞 093-7363396 (คุณเบส)</p>
        <p style="margin:4px 0;color:#555;">📞 082-8253916 (คุณนพ)</p>
        <p style="margin:4px 0;color:#555;">✉️ <a href="mailto:${ADMIN_EMAIL}" style="color:#1d4ed8;">${ADMIN_EMAIL}</a></p>
      </div>

      <p style="font-size:15px;color:#333;">ขอบคุณและยินดีต้อนรับอีกครั้ง 🙏</p>
      <p style="color:#888;font-size:13px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:16px;">
        อีเมลนี้ส่งโดยอัตโนมัติจากระบบ ${BRAND} — กรุณาอย่าตอบกลับอีเมลฉบับนี้โดยตรง
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
      to: employee.email,
      subject: `ยินดีต้อนรับเข้าสู่ทีมงาน ${BRAND} 🎉`,
      html,
    });
    logger.info({ to: employee.email }, "Employee welcome email sent");
  } catch (err) {
    logger.error({ err }, "Failed to send employee welcome email");
  }
}

const THAI_MONTHS_FULL: Record<number, string> = {
  1: "มกราคม", 2: "กุมภาพันธ์", 3: "มีนาคม", 4: "เมษายน",
  5: "พฤษภาคม", 6: "มิถุนายน", 7: "กรกฎาคม", 8: "สิงหาคม",
  9: "กันยายน", 10: "ตุลาคม", 11: "พฤศจิกายน", 12: "ธันวาคม",
};

export async function sendRentReminderEmail(params: {
  toEmail: string;
  tenantName: string;
  scheduledAt: Date;
}): Promise<void> {
  const transporter = createTransporter();
  if (!transporter) {
    throw new Error("SMTP not configured");
  }

  const baseUrl = getBaseUrl();
  const d = params.scheduledAt;
  const month = THAI_MONTHS_FULL[d.getMonth() + 1] ?? "";
  const buddhistYear = d.getFullYear() + 543;
  // Due date = 1st–5th of the month AFTER the send date (auto-calculated, crosses year boundary automatically)
  const nextMonthDate = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const dueMonth = THAI_MONTHS_FULL[nextMonthDate.getMonth() + 1] ?? "";
  const dueYear = nextMonthDate.getFullYear() + 543;

  const html = `
    <div style="font-family:'Sarabun',sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      ${coverImageHtml(baseUrl)}
      <h2 style="color:#1d4ed8;margin-top:8px;">${BRAND}</h2>
      <p style="color:#555;margin-top:0;">${TAGLINE}</p>

      <div style="background:#fefce8;border-left:4px solid #ca8a04;padding:20px;margin:20px 0;border-radius:6px;">
        <h3 style="margin:0 0 8px 0;color:#854d0e;font-size:18px;">🔔 แจ้งเตือนชำระค่าที่พักอาศัย</h3>
        <p style="margin:0;font-size:16px;color:#713f12;">
          เรียน คุณ<strong>${params.tenantName}</strong>
        </p>
      </div>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        ทางทีมงาน <strong>${BRAND}</strong> ขอแจ้งให้ท่านทราบว่าถึงกำหนดชำระค่าที่พักอาศัย
        ประจำเดือน<strong>${month}</strong> พ.ศ. <strong>${buddhistYear}</strong>
      </p>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        กรุณาชำระค่าเช่าที่พักอาศัย<strong>ภายในวันที่ 1 - 5 ${dueMonth} ${dueYear}</strong>
        ผ่านระบบออนไลน์ได้ที่:<br/>
        <a href="https://form-builder--prakanfc8.replit.app/pay" style="color:#1d4ed8;font-weight:bold;">
          https://form-builder--prakanfc8.replit.app/pay
        </a>
      </p>

      <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:16px;margin:20px 0;border-radius:6px;font-size:14px;color:#991b1b;">
        ⚠️ หากชำระเกินระยะเวลาที่กำหนด จะมีค่าปรับและค่าติดตามรวม <strong>วันละ 100 บาท</strong>
      </div>

      <p style="font-size:15px;line-height:1.8;color:#333;">
        หากท่านได้ดำเนินการชำระเรียบร้อยแล้ว กรุณาละเว้นอีเมลฉบับนี้
        ขอขอบพระคุณที่ให้ความร่วมมือครับ/ค่ะ 🙏
      </p>

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:20px 0;">
        <p style="margin:0 0 8px 0;font-weight:bold;color:#334155;">ติดต่อสำนักงาน</p>
        <p style="margin:4px 0;color:#555;">📞 093-7363396 (คุณเบส)</p>
        <p style="margin:4px 0;color:#555;">📞 082-8253916 (คุณนพ)</p>
        <p style="margin:4px 0;color:#555;">✉️ <a href="mailto:${ADMIN_EMAIL}" style="color:#1d4ed8;">${ADMIN_EMAIL}</a></p>
      </div>

      <p style="color:#888;font-size:13px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:16px;">
        อีเมลนี้ส่งโดยอัตโนมัติจากระบบ ${BRAND} — กรุณาอย่าตอบกลับอีเมลฉบับนี้โดยตรง
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"${BRAND}" <${process.env["SMTP_USER"]}>`,
    to: params.toEmail,
    subject: `แจ้งเตือนชำระค่าที่พักอาศัย ${month} ${buddhistYear} — ${BRAND}`,
    html,
  });
}
