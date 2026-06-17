import { z } from "zod";

export const tenantSchema = z.object({
  prefix: z.string().min(1, "กรุณาเลือกคำนำหน้า"),
  firstName: z.string().min(1, "กรุณากรอกชื่อจริง"),
  lastName: z.string().min(1, "กรุณากรอกนามสกุล"),
  idCardNumber: z.string().min(1, "กรุณากรอกเลขบัตรประชาชน หรือเลขหนังสือเดินทาง"),
  birthDate: z.string().min(1, "กรุณาเลือกวันเดือนปีเกิด"),
  nationality: z.string().min(1, "กรุณากรอกสัญชาติ"),
  
  phone: z.string().min(1, "กรุณากรอกเบอร์โทรศัพท์"),
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง").min(1, "กรุณากรอกอีเมล"),
  lineId: z.string().optional().nullable(),
  whatsapp: z.string().optional().nullable(),

  addressHouseNumber: z.string().min(1, "กรุณากรอกบ้านเลขที่"),
  addressMoo: z.string().optional().nullable(),
  addressSoi: z.string().optional().nullable(),
  addressRoad: z.string().optional().nullable(),
  addressSubdistrict: z.string().optional().nullable(),
  addressDistrict: z.string().min(1, "กรุณากรอกอำเภอ"),
  addressProvince: z.string().min(1, "กรุณากรอกจังหวัด"),
  addressPostalCode: z.string().optional().nullable(),
  addressCountry: z.string().min(1, "กรุณากรอกประเทศ").default("ไทย"),

  emergencyContactName: z.string().min(1, "กรุณากรอกชื่อ-นามสกุล ผู้ติดต่อฉุกเฉิน"),
  emergencyContactRelation: z.string().min(1, "กรุณากรอกความสัมพันธ์"),
  emergencyContactPhone: z.string().min(1, "กรุณากรอกเบอร์โทรศัพท์ผู้ติดต่อฉุกเฉิน"),

  building: z.string().min(1, "กรุณาเลือกอาคาร"),
  roomNumber: z.string().min(1, "กรุณาเลือกหมายเลขห้อง"),
  moveInDate: z.string().min(1, "กรุณาเลือกวันที่ต้องการเข้าอยู่"),
  rentalDuration: z.string().min(1, "กรุณาเลือกระยะเวลาการเช่า"),
  smoking: z.boolean({ required_error: "กรุณาระบุว่าสูบบุหรี่หรือไม่" }),

  idCardImagePath: z.string().optional().nullable(),
  houseRegistrationImagePath: z.string().optional().nullable(),
  passportImagePath: z.string().optional().nullable(),
  carRegistrationImagePath: z.string().optional().nullable(),
  motorcycleRegistrationImagePath: z.string().optional().nullable(),
  
  depositSlipPath: z.string().min(1, "กรุณาอัปโหลดสลิปเงินมัดจำ"),
  rentSlipPath: z.string().optional().nullable(),

  consentPrivacy: z.literal(true, { errorMap: () => ({ message: "คุณต้องยินยอมให้เก็บ รวบรวม และใช้ข้อมูลส่วนบุคคล" }) }),
  consentRentalAgreement: z.literal(true, { errorMap: () => ({ message: "คุณต้องยอมรับข้อตกลงการเช่าห้องพัก" }) }),
  consentRefundPolicy: z.literal(true, { errorMap: () => ({ message: "คุณต้องยอมรับเงื่อนไขการคืนเงินประกัน" }) }),
  consentRules: z.literal(true, { errorMap: () => ({ message: "คุณต้องยอมรับกฎระเบียบของหอพัก" }) }),
});

export type TenantFormValues = z.infer<typeof tenantSchema>;
