import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { MultiFileUpload } from "@/components/multi-file-upload";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCreateTenant, useGetSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListTenantsQueryKey, getGetTenantStatsQueryKey } from "@workspace/api-client-react";
import { FileUpload } from "@/components/file-upload";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Settings, BedDouble, Phone, Car, PenLine } from "lucide-react";
import { Link } from "wouter";
import { useLang } from "@/contexts/LanguageContext";
import { LangToggle } from "@/components/lang-toggle";

// ── Translations ──────────────────────────────────────────────────────────────
const T = {
  th: {
    nav_rooms: "ดูตัวอย่างห้องพัก",
    nav_contact: "ติดต่อผู้ดูแลที่พัก",
    nav_taxi_fallback: "เรียกแท็กซี่บริการผู้พักอาศัย",
    nav_edit_profile: "แก้ไขข้อมูลส่วนตัว",
    taxi_title: "กำลังออกจากเว็บไซต์",
    taxi_desc: "คุณกำลังจะไปยังเว็บไซต์ของพาร์ตเนอร์ภายนอก ต้องการดำเนินการต่อหรือไม่?",
    taxi_cancel: "ยกเลิก",
    taxi_go: "ไปยังเว็บไซต์พาร์ตเนอร์",
    header_sub: "ระบบลงทะเบียนผู้เช่าห้องพักออนไลน์",
    admin: "ผู้ดูแลระบบ",
    lang_switch: "EN",
    form_intro: "กรุณากรอกข้อมูลให้ครบถ้วนเพื่อความสะดวกในการเข้าพักและการทำสัญญาเช่าห้องพัก",
    form_required: "ช่องที่มีเครื่องหมาย * จำเป็นต้องกรอก",
    sec1: "หมวดที่ 1 ข้อมูลส่วนตัวผู้เช่า",
    sec2: "หมวดที่ 2 ข้อมูลการติดต่อ",
    sec3: "หมวดที่ 3 ที่อยู่ปัจจุบัน",
    sec4: "หมวดที่ 4 ผู้ติดต่อฉุกเฉิน",
    sec5: "หมวดที่ 5 ข้อมูลการเช่าห้องพัก",
    sec6: "หมวดที่ 6 การชำระเงิน",
    sec_consent: "การยินยอมทางกฎหมาย",
    prefix: "คำนำหน้า",
    prefix_ph: "เลือก",
    p_mr: "นาย",
    p_mrs: "นาง",
    p_miss: "นางสาว",
    p_other: "อื่นๆ",
    first_name: "ชื่อจริง",
    last_name: "นามสกุล",
    id_num: "เลขบัตรประชาชน หรือเลขหนังสือเดินทาง",
    id_num_ph: "เลขบัตรประชาชน / หนังสือเดินทาง",
    birth: "วันเดือนปีเกิด",
    age: "อายุ (คำนวณอัตโนมัติ)",
    age_unit: "ปี",
    nat: "สัญชาติ",
    co_resident: "ผู้อยู่ร่วมห้อง (ถ้ามี)",
    co_resident_checkbox: "มีผู้อยู่ร่วมห้อง",
    co_resident_first: "ชื่อผู้อยู่ร่วมห้อง",
    co_resident_last: "นามสกุลผู้อยู่ร่วมห้อง",
    upload_docs: "อัปโหลดเอกสาร",
    id_img: "รูปบัตรประชาชน",
    id_img_upload: "อัปโหลดรูปบัตรประชาชน",
    house_img: "รูปสำเนาทะเบียนบ้าน",
    house_img_upload: "อัปโหลดสำเนาทะเบียนบ้าน",
    passport_img: "รูปหนังสือเดินทาง (เฉพาะชาวต่างชาติ)",
    passport_img_upload: "อัปโหลดหนังสือเดินทาง",
    phone: "เบอร์โทรศัพท์",
    email: "อีเมล",
    line: "LINE ID (ไม่บังคับ)",
    wa: "WhatsApp (ไม่บังคับ)",
    addr_no: "บ้านเลขที่",
    moo: "หมู่",
    soi: "ซอย",
    road: "ถนน",
    subdistrict: "ตำบล",
    district: "อำเภอ",
    province: "จังหวัด",
    postal: "รหัสไปรษณีย์",
    country: "ประเทศ",
    emg_name: "ชื่อ-นามสกุล",
    emg_rel: "ความสัมพันธ์",
    emg_rel_ph: "เช่น บิดา, มารดา, พี่, น้อง",
    emg_phone: "เบอร์โทรศัพท์",
    building: "เลือกอาคาร",
    building_ph: "เลือกอาคาร",
    room: "เลือกหมายเลขห้อง",
    room_ph: "เลือกห้อง",
    room_prefix: "ห้อง",
    move_in: "วันที่ต้องการเข้าอยู่",
    duration: "ระยะเวลาการเช่า",
    duration_ph: "เลือกระยะเวลา",
    smoking: "สูบบุหรี่หรือไม่",
    smoke_yes: "ใช่",
    smoke_no: "ไม่ใช่",
    upload_extra: "อัปโหลดเพิ่มเติม (ถ้ามี)",
    car: "รูปทะเบียนรถยนต์",
    car_upload: "อัปโหลดทะเบียนรถยนต์",
    moto: "รูปทะเบียนรถจักรยานยนต์",
    moto_upload: "อัปโหลดทะเบียนรถจักรยานยนต์",
    payment_qr_a: "ชำระเงินตึก A",
    payment_qr_b: "ชำระเงินตึก B",
    payment_amounts: "โปรดกรอกจำนวนเงินที่สแกนจ่าย",
    payment_deposit: "ค่าประกัน",
    payment_advance: "ค่าล่วงหน้า",
    payment_rent: "ค่าเช่า",
    payment_other: "ค่าอื่นๆ (ถ้ามี)",
    payment_note: "หากท่านไม่ได้ชำระข้อใดกรุณาเว้นช่องว่าง",
    slip_upload: "อัปโหลดสลิปการโอนเงิน (สูงสุด 5 ใบ ขนาดไม่เกิน 15MB)",
    slip_warning: "กรณีอัปโหลดสลิปผิดหรือต้องการแก้ไขข้อมูลโปรดติดต่อ 082-8253916 (คุณนพ)",
    deposit: "สลิปการโอนเงิน",
    deposit_upload: "อัปโหลดสลิปการโอนเงิน",
    c_privacy: "ยินยอมให้ Sirirak Apartment Songkhla เก็บ รวบรวม และใช้ข้อมูลส่วนบุคคล",
    c_rental: "ยอมรับข้อตกลงการเช่าห้องพัก",
    c_refund: "ยอมรับเงื่อนไขการคืนเงินประกัน",
    c_rules: "ยอมรับกฎระเบียบของหอพัก",
    submit: "ลงทะเบียนเข้าพัก",
    submitting: "กำลังส่งข้อมูล...",
    err_default: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
    success_title: "ลงทะเบียนสำเร็จ",
    success_msg: "ทาง Sirirak Apartment Songkhla ได้รับข้อมูลการลงทะเบียนของท่านเรียบร้อยแล้ว เจ้าหน้าที่จะตรวจสอบข้อมูล เอกสาร และสลิปการชำระเงินก่อนทำการยืนยันสิทธิ์เข้าพัก",
    success_contact: "หากมีข้อสงสัย กรุณาติดต่อ",
    reg_again: "ลงทะเบียนใหม่",
    loc_title: "📍 ที่ตั้งหอพัก",
    loc1: "17 หอพักศิริรักษ์ 5 ถนนราษฎร์อุทิศ 1",
    loc2: "ตำบลบ่อยาง อำเภอเมืองสงขลา สงขลา 90000",
    maps: "เปิดใน Google Maps →",
    tagline: "ศิริรักษ์ สงขลา หอพักนักศึกษาราคาประหยัด",
    partners: "พาร์ตเนอร์ของเรา",
    partners_sub: "บริการที่แนะนำสำหรับผู้พักอาศัย",
    visit: "เยี่ยมชม →",
  },
  en: {
    nav_rooms: "View Rooms",
    nav_contact: "Contact Manager",
    nav_taxi_fallback: "Resident Taxi Service",
    nav_edit_profile: "Edit Profile",
    taxi_title: "Opening External Link",
    taxi_desc: "You are about to open a partner website in a new tab. Do you want to continue?",
    taxi_cancel: "Cancel",
    taxi_go: "Go to Partner Site",
    header_sub: "Online Tenant Registration System",
    admin: "Admin",
    lang_switch: "ไทย",
    form_intro: "Please fill in all required information for your room rental registration.",
    form_required: "Fields marked with * are required.",
    sec1: "Section 1: Personal Information",
    sec2: "Section 2: Contact Information",
    sec3: "Section 3: Current Address",
    sec4: "Section 4: Emergency Contact",
    sec5: "Section 5: Room Rental Details",
    sec6: "Section 6: Payment",
    sec_consent: "Legal Consents",
    prefix: "Title",
    prefix_ph: "Select",
    p_mr: "Mr.",
    p_mrs: "Mrs.",
    p_miss: "Miss",
    p_other: "Other",
    first_name: "First Name",
    last_name: "Last Name",
    id_num: "ID Card / Passport Number",
    id_num_ph: "ID Card / Passport Number",
    birth: "Date of Birth",
    age: "Age (Auto-calculated)",
    age_unit: "yrs",
    nat: "Nationality",
    co_resident: "Co-Resident (if any)",
    co_resident_checkbox: "Has a co-resident",
    co_resident_first: "Co-Resident First Name",
    co_resident_last: "Co-Resident Last Name",
    upload_docs: "Upload Documents",
    id_img: "ID Card Photo",
    id_img_upload: "Upload ID Card Photo",
    house_img: "House Registration Copy",
    house_img_upload: "Upload House Registration",
    passport_img: "Passport Photo (Foreigners Only)",
    passport_img_upload: "Upload Passport",
    phone: "Phone Number",
    email: "Email",
    line: "LINE ID (Optional)",
    wa: "WhatsApp (Optional)",
    addr_no: "House/Building No.",
    moo: "Moo",
    soi: "Soi / Lane",
    road: "Road",
    subdistrict: "Subdistrict",
    district: "District",
    province: "Province",
    postal: "Postal Code",
    country: "Country",
    emg_name: "Full Name",
    emg_rel: "Relationship",
    emg_rel_ph: "e.g. Father, Mother, Sibling",
    emg_phone: "Phone Number",
    building: "Select Building",
    building_ph: "Select Building",
    room: "Select Room Number",
    room_ph: "Select Room",
    room_prefix: "Room",
    move_in: "Desired Move-in Date",
    duration: "Rental Duration",
    duration_ph: "Select Duration",
    smoking: "Do you smoke?",
    smoke_yes: "Yes",
    smoke_no: "No",
    upload_extra: "Additional Documents (if any)",
    car: "Car Registration",
    car_upload: "Upload Car Registration",
    moto: "Motorcycle Registration",
    moto_upload: "Upload Motorcycle Registration",
    payment_qr_a: "Pay Building A",
    payment_qr_b: "Pay Building B",
    payment_amounts: "Please enter the amount you paid",
    payment_deposit: "Security Deposit",
    payment_advance: "Advance Payment",
    payment_rent: "Rent",
    payment_other: "Other Fees (if any)",
    payment_note: "If you did not pay any item, please leave it blank",
    slip_upload: "Upload Transfer Slips (max 5, each up to 15MB)",
    slip_warning: "If you uploaded the wrong slip or need to make changes, please contact 082-8253916 (Khun Nop)",
    deposit: "Transfer Slip",
    deposit_upload: "Upload Transfer Slip",
    c_privacy: "I consent to Sirirak Apartment Songkhla collecting and using my personal data",
    c_rental: "I accept the room rental agreement",
    c_refund: "I accept the deposit refund policy",
    c_rules: "I accept the dormitory rules and regulations",
    submit: "Submit Registration",
    submitting: "Submitting...",
    err_default: "An error occurred. Please try again.",
    success_title: "Registration Successful",
    success_msg: "Sirirak Apartment Songkhla has received your registration. Our staff will review your information, documents, and payment slip before confirming your tenancy.",
    success_contact: "For inquiries, please contact",
    reg_again: "Register Again",
    loc_title: "📍 Our Location",
    loc1: "17 Sirirak 5, Ratsuthit 1 Rd.",
    loc2: "Bo Yang, Mueang Songkhla, Songkhla 90000",
    maps: "Open in Google Maps →",
    tagline: "Affordable Student Accommodation in Songkhla",
    partners: "Our Partners",
    partners_sub: "Recommended services for residents",
    visit: "Visit →",
  },
} as const;

type Lang = keyof typeof T;

// ── Nav bar ───────────────────────────────────────────────────────────────────
function HomeNavBar() {
  const { data: settings } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });
  const { lang } = useLang();
  const tr = T[lang];
  const taxiUrl = settings?.taxiUrl?.trim() ?? "";
  const taxiLabel = lang === "en"
    ? tr.nav_taxi_fallback
    : (settings?.taxiLabel?.trim() || tr.nav_taxi_fallback);

  const goTaxi = () => {
    if (!taxiUrl) return;
    window.open(taxiUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <nav className="max-w-3xl mx-auto px-2.5 py-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Link href="/rooms" className="block">
          <button
            className="group w-full flex flex-col items-center justify-center gap-1.5 px-2 py-4 rounded-2xl text-white font-semibold text-xs sm:text-[13px] leading-tight text-center transition-all duration-200 select-none
              bg-gradient-to-br from-pink-400 to-rose-600
              shadow-[0_4px_16px_rgba(225,29,72,0.30)]
              hover:shadow-[0_8px_24px_rgba(225,29,72,0.42)] hover:-translate-y-[2px]
              active:scale-[0.96] active:translate-y-0 active:shadow-[0_2px_8px_rgba(225,29,72,0.20)]
              border border-white/20"
            data-testid="nav-rooms"
          >
            <BedDouble className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 drop-shadow-sm" />
            {tr.nav_rooms}
          </button>
        </Link>

        <Link href="/contact" className="block">
          <button
            className="group w-full flex flex-col items-center justify-center gap-1.5 px-2 py-4 rounded-2xl text-white font-semibold text-xs sm:text-[13px] leading-tight text-center transition-all duration-200 select-none
              bg-gradient-to-br from-amber-400 to-orange-500
              shadow-[0_4px_16px_rgba(245,158,11,0.30)]
              hover:shadow-[0_8px_24px_rgba(245,158,11,0.42)] hover:-translate-y-[2px]
              active:scale-[0.96] active:translate-y-0 active:shadow-[0_2px_8px_rgba(245,158,11,0.20)]
              border border-white/20"
            data-testid="nav-contact"
          >
            <Phone className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 drop-shadow-sm" />
            {tr.nav_contact}
          </button>
        </Link>

        <button
          onClick={goTaxi}
          disabled={!taxiUrl}
          className="group flex flex-col items-center justify-center gap-1.5 px-2 py-4 rounded-2xl text-white font-semibold text-xs sm:text-[13px] leading-tight text-center transition-all duration-200 select-none
            bg-gradient-to-br from-emerald-400 to-green-700
            shadow-[0_4px_16px_rgba(5,150,105,0.30)]
            hover:shadow-[0_8px_24px_rgba(5,150,105,0.42)] hover:-translate-y-[2px]
            active:scale-[0.96] active:translate-y-0 active:shadow-[0_2px_8px_rgba(5,150,105,0.20)]
            border border-white/20
            disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-[0_4px_16px_rgba(5,150,105,0.30)] disabled:hover:translate-y-0"
          data-testid="nav-taxi"
        >
          <Car className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 drop-shadow-sm" />
          {taxiLabel}
        </button>

        <Link href="/edit-profile" className="block">
          <button
            className="group w-full flex flex-col items-center justify-center gap-1.5 px-2 py-4 rounded-2xl text-white font-semibold text-xs sm:text-[13px] leading-tight text-center transition-all duration-200 select-none
              bg-gradient-to-br from-blue-500 to-indigo-700
              shadow-[0_4px_16px_rgba(79,70,229,0.30)]
              hover:shadow-[0_8px_24px_rgba(79,70,229,0.42)] hover:-translate-y-[2px]
              active:scale-[0.96] active:translate-y-0 active:shadow-[0_2px_8px_rgba(79,70,229,0.20)]
              border border-white/20"
            data-testid="nav-edit-profile"
          >
            <PenLine className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 drop-shadow-sm" />
            {tr.nav_edit_profile}
          </button>
        </Link>
      </div>
    </nav>
  );
}

// ── Schema ─────────────────────────────────────────────────────────────────────
const tenantSchema = z.object({
  prefix: z.string().min(1, "กรุณาเลือกคำนำหน้า"),
  firstName: z.string().min(1, "กรุณากรอกชื่อจริง"),
  lastName: z.string().min(1, "กรุณากรอกนามสกุล"),
  idCardNumber: z.string().min(5, "กรุณากรอกเลขบัตรประชาชนหรือหนังสือเดินทาง"),
  birthDate: z.string().min(1, "กรุณาเลือกวันเกิด"),
  nationality: z.string().min(1, "กรุณากรอกสัญชาติ"),
  phone: z.string().min(9, "กรุณากรอกเบอร์โทรศัพท์"),
  email: z.string().email("กรุณากรอกอีเมลที่ถูกต้อง"),
  lineId: z.string().optional(),
  whatsapp: z.string().optional(),
  addressHouseNumber: z.string().min(1, "กรุณากรอกบ้านเลขที่"),
  addressMoo: z.string().optional(),
  addressSoi: z.string().optional(),
  addressRoad: z.string().optional(),
  addressSubdistrict: z.string().optional(),
  addressDistrict: z.string().min(1, "กรุณากรอกอำเภอ"),
  addressProvince: z.string().min(1, "กรุณากรอกจังหวัด"),
  addressPostalCode: z.string().optional(),
  addressCountry: z.string().min(1, "กรุณากรอกประเทศ"),
  emergencyContactName: z.string().min(1, "กรุณากรอกชื่อผู้ติดต่อฉุกเฉิน"),
  emergencyContactRelation: z.string().min(1, "กรุณากรอกความสัมพันธ์"),
  emergencyContactPhone: z.string().min(9, "กรุณากรอกเบอร์โทรผู้ติดต่อฉุกเฉิน"),
  building: z.string().min(1, "กรุณาเลือกอาคาร"),
  roomNumber: z.string().min(1, "กรุณาเลือกหมายเลขห้อง"),
  moveInDate: z.string().min(1, "กรุณาเลือกวันที่เข้าอยู่"),
  rentalDuration: z.string().min(1, "กรุณาเลือกระยะเวลาเช่า"),
  smoking: z.boolean(),
  coResidentFirstName: z.string().optional(),
  coResidentLastName: z.string().optional(),
  paymentDepositAmount: z.string().optional(),
  paymentAdvanceAmount: z.string().optional(),
  paymentRentAmount: z.string().optional(),
  paymentOtherAmount: z.string().optional(),
  depositSlipPaths: z.array(z.string()).default([]),
  idCardImagePath: z.string().optional().nullable(),
  houseRegistrationImagePath: z.string().optional().nullable(),
  passportImagePath: z.string().optional().nullable(),
  carRegistrationImagePath: z.string().optional().nullable(),
  motorcycleRegistrationImagePath: z.string().optional().nullable(),
  depositSlipPath: z.string().optional().nullable(),
  rentSlipPath: z.string().optional().nullable(),
  consentPrivacy: z.boolean().refine((v) => v, "กรุณายินยอมการเก็บข้อมูลส่วนบุคคล"),
  consentRentalAgreement: z.boolean().refine((v) => v, "กรุณายอมรับข้อตกลงการเช่า"),
  consentRefundPolicy: z.boolean().refine((v) => v, "กรุณายอมรับเงื่อนไขการคืนเงิน"),
  consentRules: z.boolean().refine((v) => v, "กรุณายอมรับกฎระเบียบหอพัก"),
});

type TenantFormValues = z.infer<typeof tenantSchema>;

function calculateAge(birthDate: string): number {
  if (!birthDate) return 0;
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

const BUILDINGS = ["อาคาร A", "อาคาร B", "อาคาร C"];
const ROOMS = ["101","102","103","201","202","203","301","302","303","401","402","403"];
const DURATIONS_TH = ["1 เดือน", "3 เดือน", "6 เดือน", "12 เดือน"];
const DURATIONS_EN = ["1 Month", "3 Months", "6 Months", "12 Months"];

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Home() {
  const [submitted, setSubmitted] = useState(false);
  const [qrOpen, setQrOpen] = useState<"A" | "B" | null>(null);
  const [hasCoResident, setHasCoResident] = useState(false);
  const queryClient = useQueryClient();
  const createTenant = useCreateTenant();
  const { lang } = useLang();
  const tr = T[lang];

  const { data: siteSettings } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });
  const successPhones = (siteSettings?.contactPhones ?? "")
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);

  const form = useForm<TenantFormValues>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      prefix: "",
      firstName: "",
      lastName: "",
      idCardNumber: "",
      birthDate: "",
      nationality: "ไทย",
      phone: "",
      email: "",
      lineId: "",
      whatsapp: "",
      addressHouseNumber: "",
      addressMoo: "",
      addressSoi: "",
      addressRoad: "",
      addressSubdistrict: "",
      addressDistrict: "",
      addressProvince: "",
      addressPostalCode: "",
      addressCountry: "ไทย",
      emergencyContactName: "",
      emergencyContactRelation: "",
      emergencyContactPhone: "",
      building: "",
      roomNumber: "",
      moveInDate: "",
      rentalDuration: "",
      smoking: false,
      coResidentFirstName: "",
      coResidentLastName: "",
      paymentDepositAmount: "",
      paymentAdvanceAmount: "",
      paymentRentAmount: "",
      paymentOtherAmount: "",
      depositSlipPaths: [],
      idCardImagePath: null,
      houseRegistrationImagePath: null,
      passportImagePath: null,
      carRegistrationImagePath: null,
      motorcycleRegistrationImagePath: null,
      depositSlipPath: null,
      rentSlipPath: null,
      consentPrivacy: false,
      consentRentalAgreement: false,
      consentRefundPolicy: false,
      consentRules: false,
    },
  });

  const birthDate = form.watch("birthDate");
  const age = calculateAge(birthDate);
  const allConsents =
    form.watch("consentPrivacy") &&
    form.watch("consentRentalAgreement") &&
    form.watch("consentRefundPolicy") &&
    form.watch("consentRules");

  const onSubmit = (values: TenantFormValues) => {
    createTenant.mutate(
      {
        data: {
          ...values,
          lineId: values.lineId || null,
          whatsapp: values.whatsapp || null,
          addressMoo: values.addressMoo || null,
          addressSoi: values.addressSoi || null,
          addressRoad: values.addressRoad || null,
          addressSubdistrict: values.addressSubdistrict || null,
          addressPostalCode: values.addressPostalCode || null,
          coResidentFirstName: values.coResidentFirstName || null,
          coResidentLastName: values.coResidentLastName || null,
          paymentDepositAmount: values.paymentDepositAmount != null && values.paymentDepositAmount !== "" ? String(values.paymentDepositAmount) : null,
          paymentAdvanceAmount: values.paymentAdvanceAmount != null && values.paymentAdvanceAmount !== "" ? String(values.paymentAdvanceAmount) : null,
          paymentRentAmount: values.paymentRentAmount != null && values.paymentRentAmount !== "" ? String(values.paymentRentAmount) : null,
          paymentOtherAmount: values.paymentOtherAmount != null && values.paymentOtherAmount !== "" ? String(values.paymentOtherAmount) : null,
          depositSlipPaths: values.depositSlipPaths.length > 0 ? JSON.stringify(values.depositSlipPaths) : null,
          idCardImagePath: values.idCardImagePath || null,
          houseRegistrationImagePath: values.houseRegistrationImagePath || null,
          passportImagePath: values.passportImagePath || null,
          carRegistrationImagePath: values.carRegistrationImagePath || null,
          motorcycleRegistrationImagePath: values.motorcycleRegistrationImagePath || null,
          depositSlipPath: values.depositSlipPath || null,
          rentSlipPath: values.rentSlipPath || null,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTenantsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTenantStatsQueryKey() });
          setSubmitted(true);
        },
      },
    );
  };

  // ── Success screen ──────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center space-y-6 py-16">
          <CheckCircle2 className="w-20 h-20 text-primary mx-auto" />
          <h2 className="text-2xl font-semibold text-foreground">{tr.success_title}</h2>
          <p className="text-muted-foreground leading-relaxed">{tr.success_msg}</p>
          <div className="bg-secondary rounded-lg p-6 text-left space-y-3">
            <p className="font-medium text-foreground">{tr.success_contact}</p>
            <div className="space-y-2 text-sm text-muted-foreground">
              {successPhones.map((phone, i) => (
                <p key={i}>📞 {phone}</p>
              ))}
              {siteSettings?.contactEmail && <p>✉️ {siteSettings.contactEmail}</p>}
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setSubmitted(false);
              form.reset();
            }}
          >
            {tr.reg_again}
          </Button>
        </div>
      </div>
    );
  }

  // ── Form ────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-dots">
      {/* Cover Header */}
      <header className="relative overflow-hidden bg-slate-800">
        <img
          src="/cover.jpeg"
          alt="Sirirak Apartment Songkhla"
          className="w-full h-44 sm:h-56 md:h-72 object-cover object-center block"
          data-testid="site-title"
        />
        <div className="absolute inset-0 bg-black/10" />
        {/* Language toggle - top left */}
        <div className="absolute top-3 left-3">
          <LangToggle />
        </div>
        {/* Admin link - top right */}
        <div className="absolute top-3 right-3">
          <Link href="/admin">
            <button
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white/80 hover:bg-white text-slate-700 shadow transition-colors backdrop-blur-sm"
              data-testid="button-admin-link"
            >
              <Settings className="w-3.5 h-3.5" />
              {tr.admin}
            </button>
          </Link>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4 text-center">
          <p className="text-xs md:text-sm font-medium tracking-wide">{tr.header_sub}</p>
        </div>
      </header>

      {/* Orange nav bar */}
      <HomeNavBar />

      {/* Form */}
      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-card rounded-lg border border-card-border p-4 mb-6">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {tr.form_intro}{" "}
            {tr.form_required.includes("*") ? (
              <>
                {tr.form_required.split("*")[0]}
                <span className="text-destructive font-medium">*</span>
                {tr.form_required.split("*")[1]}
              </>
            ) : (
              tr.form_required
            )}
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

            {/* Section 1 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec1}</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="prefix"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.prefix} <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-prefix">
                            <SelectValue placeholder={tr.prefix_ph} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="นาย">{tr.p_mr}</SelectItem>
                          <SelectItem value="นาง">{tr.p_mrs}</SelectItem>
                          <SelectItem value="นางสาว">{tr.p_miss}</SelectItem>
                          <SelectItem value="อื่นๆ">{tr.p_other}</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.first_name} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.first_name} {...field} data-testid="input-firstName" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.last_name} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.last_name} {...field} data-testid="input-lastName" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="idCardNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr.id_num} <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder={tr.id_num_ph} {...field} data-testid="input-idCardNumber" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="birthDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.birth} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-birthDate" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <Label>{tr.age}</Label>
                  <Input
                    value={birthDate ? `${age} ${tr.age_unit}` : ""}
                    readOnly
                    disabled
                    className="bg-muted"
                    data-testid="text-age"
                  />
                </div>
                <FormField
                  control={form.control}
                  name="nationality"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.nat} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.nat} {...field} data-testid="input-nationality" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-3 rounded-lg border border-dashed border-border p-4 bg-muted/30">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hasCoResident}
                    onChange={(e) => {
                      setHasCoResident(e.target.checked);
                      if (!e.target.checked) {
                        form.setValue("coResidentFirstName", "");
                        form.setValue("coResidentLastName", "");
                      }
                    }}
                    className="w-4 h-4 accent-primary"
                    data-testid="checkbox-hasCoResident"
                  />
                  <span className="text-sm font-medium text-foreground">{tr.co_resident_checkbox}</span>
                </label>
                {hasCoResident && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <FormField
                      control={form.control}
                      name="coResidentFirstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{tr.co_resident_first}</FormLabel>
                          <FormControl>
                            <Input placeholder={tr.co_resident_first} {...field} data-testid="input-coResidentFirstName" autoComplete="new-password" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="coResidentLastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{tr.co_resident_last}</FormLabel>
                          <FormControl>
                            <Input placeholder={tr.co_resident_last} {...field} data-testid="input-coResidentLastName" autoComplete="new-password" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">{tr.upload_docs}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="idCardImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.id_img}</FormLabel>
                        <FileUpload
                          label={tr.id_img_upload}
                          value={field.value}
                          onUploadSuccess={(path) => field.onChange(path)}
                          onRemove={() => field.onChange(null)}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="houseRegistrationImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.house_img}</FormLabel>
                        <FileUpload
                          label={tr.house_img_upload}
                          value={field.value}
                          onUploadSuccess={(path) => field.onChange(path)}
                          onRemove={() => field.onChange(null)}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="passportImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.passport_img}</FormLabel>
                        <FileUpload
                          label={tr.passport_img_upload}
                          value={field.value}
                          onUploadSuccess={(path) => field.onChange(path)}
                          onRemove={() => field.onChange(null)}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </section>

            {/* Section 2 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec2}</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.phone} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="0xx-xxx-xxxx" {...field} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.email} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="example@email.com" {...field} data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lineId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.line}</FormLabel>
                      <FormControl>
                        <Input placeholder="LINE ID" {...field} data-testid="input-lineId" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="whatsapp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.wa}</FormLabel>
                      <FormControl>
                        <Input placeholder="WhatsApp" {...field} data-testid="input-whatsapp" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            {/* Section 3 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec3}</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="addressHouseNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.addr_no} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.addr_no} {...field} data-testid="input-addressHouseNumber" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressMoo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.moo}</FormLabel>
                      <FormControl>
                        <Input placeholder={tr.moo} {...field} data-testid="input-addressMoo" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressSoi"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.soi}</FormLabel>
                      <FormControl>
                        <Input placeholder={tr.soi} {...field} data-testid="input-addressSoi" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressRoad"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.road}</FormLabel>
                      <FormControl>
                        <Input placeholder={tr.road} {...field} data-testid="input-addressRoad" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressSubdistrict"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.subdistrict}</FormLabel>
                      <FormControl>
                        <Input placeholder={tr.subdistrict} {...field} data-testid="input-addressSubdistrict" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressDistrict"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.district} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.district} {...field} data-testid="input-addressDistrict" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressProvince"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.province} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.province} {...field} data-testid="input-addressProvince" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressPostalCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.postal}</FormLabel>
                      <FormControl>
                        <Input placeholder={tr.postal} {...field} data-testid="input-addressPostalCode" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressCountry"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>{tr.country} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.country} {...field} data-testid="input-addressCountry" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            {/* Section 4 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec4}</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="emergencyContactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.emg_name} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.emg_name} {...field} data-testid="input-emergencyContactName" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="emergencyContactRelation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.emg_rel} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder={tr.emg_rel_ph} {...field} data-testid="input-emergencyContactRelation" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="emergencyContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.emg_phone} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="0xx-xxx-xxxx" {...field} data-testid="input-emergencyContactPhone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            {/* Section 5 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec5}</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="building"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.building} <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-building">
                            <SelectValue placeholder={tr.building_ph} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {BUILDINGS.map((b, i) => (
                            <SelectItem key={b} value={b}>
                              {lang === "en" ? `Building ${["A", "B", "C"][i]}` : b}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="roomNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.room} <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-roomNumber">
                            <SelectValue placeholder={tr.room_ph} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ROOMS.map((r) => (
                            <SelectItem key={r} value={r}>{tr.room_prefix} {r}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="moveInDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.move_in} <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-moveInDate" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rentalDuration"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr.duration} <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-rentalDuration">
                            <SelectValue placeholder={tr.duration_ph} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {DURATIONS_TH.map((d, i) => (
                            <SelectItem key={d} value={d}>
                              {lang === "en" ? DURATIONS_EN[i] : d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="smoking"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr.smoking} <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={(v) => field.onChange(v === "true")}
                        value={field.value ? "true" : "false"}
                        className="flex gap-6 mt-1"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="true" id="smoking-yes" data-testid="radio-smoking-yes" />
                          <Label htmlFor="smoking-yes">{tr.smoke_yes}</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="false" id="smoking-no" data-testid="radio-smoking-no" />
                          <Label htmlFor="smoking-no">{tr.smoke_no}</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">{tr.upload_extra}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="carRegistrationImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.car}</FormLabel>
                        <FileUpload
                          label={tr.car_upload}
                          value={field.value}
                          onUploadSuccess={(path) => field.onChange(path)}
                          onRemove={() => field.onChange(null)}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="motorcycleRegistrationImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.moto}</FormLabel>
                        <FileUpload
                          label={tr.moto_upload}
                          value={field.value}
                          onUploadSuccess={(path) => field.onChange(path)}
                          onRemove={() => field.onChange(null)}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </section>

            {/* Section 6 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec6}</h2>
              </div>

              {/* QR payment buttons */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setQrOpen("A")}
                  className="px-5 py-2.5 rounded-md text-sm font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors"
                >
                  {tr.payment_qr_a}
                </button>
                <button
                  type="button"
                  onClick={() => setQrOpen("B")}
                  className="px-5 py-2.5 rounded-md text-sm font-semibold text-white bg-green-600 hover:bg-green-700 active:bg-green-800 transition-colors"
                >
                  {tr.payment_qr_b}
                </button>
              </div>

              {/* QR code dialog */}
              <Dialog open={qrOpen !== null} onOpenChange={() => setQrOpen(null)}>
                <DialogContent className="max-w-sm p-4">
                  <img
                    src={qrOpen === "A" ? "/qr-building-a.jpeg" : "/qr-building-b.jpeg"}
                    alt={`QR Code ตึก ${qrOpen}`}
                    className="w-full rounded-lg"
                  />
                </DialogContent>
              </Dialog>

              {/* Payment amounts */}
              <div className="space-y-3 rounded-lg border border-border p-4">
                <p className="text-sm font-medium text-foreground">{tr.payment_amounts}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="paymentDepositAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.payment_deposit}</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="paymentAdvanceAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.payment_advance}</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="paymentRentAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.payment_rent}</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="paymentOtherAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr.payment_other}</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <p className="text-sm font-medium text-destructive">{tr.payment_note}</p>
              </div>

              {/* Multi-slip upload */}
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">{tr.slip_upload}</p>
                <MultiFileUpload
                  max={5}
                  value={form.watch("depositSlipPaths")}
                  onChange={(paths) => form.setValue("depositSlipPaths", paths)}
                />
                <p className="text-sm font-medium text-destructive">{tr.slip_warning}</p>
              </div>
            </section>

            {/* Consents */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">{tr.sec_consent}</h2>
              </div>
              <div className="space-y-4">
                {(
                  [
                    { name: "consentPrivacy" as const, label: tr.c_privacy, testid: "check-consentPrivacy" },
                    { name: "consentRentalAgreement" as const, label: tr.c_rental, testid: "check-consentRentalAgreement" },
                    { name: "consentRefundPolicy" as const, label: tr.c_refund, testid: "check-consentRefundPolicy" },
                    { name: "consentRules" as const, label: tr.c_rules, testid: "check-consentRules" },
                  ] as const
                ).map(({ name, label, testid }) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem className="flex items-start gap-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid={testid}
                          />
                        </FormControl>
                        <div>
                          <FormLabel className="font-normal leading-relaxed cursor-pointer">
                            {label}
                          </FormLabel>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </section>

            {/* Error display */}
            {createTenant.isError && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4">
                <p className="text-sm text-destructive font-medium">
                  {(createTenant.error as any)?.data?.error || tr.err_default}
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-13 text-base font-semibold rounded-2xl shadow-[0_4px_16px_rgba(var(--primary)/0.35)] hover:shadow-[0_8px_24px_rgba(var(--primary)/0.45)] hover:-translate-y-[1px] active:scale-[0.98] transition-all duration-200"
              disabled={!allConsents || createTenant.isPending}
              data-testid="button-submit"
            >
              {createTenant.isPending ? tr.submitting : tr.submit}
            </Button>
          </form>
        </Form>

        {/* Partners */}
        <section className="mt-12 pt-8 border-t border-border">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 bg-primary rounded-full shrink-0" />
            <h2 className="text-base font-semibold text-foreground">{tr.partners}</h2>
            <span className="text-xs text-muted-foreground ml-1">{tr.partners_sub}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <a
              href={siteSettings?.taxiUrl?.trim() || undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!siteSettings?.taxiUrl?.trim()}
              className="group block rounded-xl overflow-hidden border border-border bg-background hover:border-primary/50 hover:shadow-lg transition-all duration-200 aria-disabled:opacity-60 aria-disabled:pointer-events-none"
            >
              <div className="overflow-hidden">
                <img
                  src="/southern-taxi.jpeg"
                  alt="Southern Taxi & Tours — Premium Transport in Southern Thailand"
                  className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">Southern Taxi & Tours</p>
                  <p className="text-xs text-muted-foreground">Premium Transport in Southern Thailand</p>
                </div>
                <span className="text-xs text-primary font-medium shrink-0">{tr.visit}</span>
              </div>
            </a>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-12 pt-8 border-t border-border space-y-6">
          <div className="rounded-xl overflow-hidden border border-border shadow-sm">
            <iframe
              title="ที่ตั้งหอพักศิริรักษ์ สงขลา"
              src="https://maps.google.com/maps?q=17+%E0%B8%AB%E0%B8%AD%E0%B8%9E%E0%B8%B1%E0%B8%81%E0%B8%A8%E0%B8%B4%E0%B8%A3%E0%B8%B4%E0%B8%A3%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B9%8C+5+%E0%B8%96%E0%B8%99%E0%B8%99%E0%B8%A3%E0%B8%B2%E0%B8%A9%E0%B8%8F%E0%B8%A3%E0%B9%8C%E0%B8%AD%E0%B8%B8%E0%B8%97%E0%B8%B4%E0%B8%A8+1+%E0%B8%95%E0%B8%B3%E0%B8%9A%E0%B8%A5%E0%B8%9A%E0%B9%88%E0%B8%AD%E0%B8%A2%E0%B8%B2%E0%B8%87+%E0%B8%AD%E0%B8%B3%E0%B9%80%E0%B8%A0%E0%B8%AD%E0%B9%80%E0%B8%A1%E0%B8%B7%E0%B8%AD%E0%B8%87%E0%B8%AA%E0%B8%87%E0%B8%82%E0%B8%A5%E0%B8%B2+%E0%B8%AA%E0%B8%87%E0%B8%82%E0%B8%A5%E0%B8%B2+90000&output=embed&hl=th&z=16"
              width="100%"
              height="320"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground pb-2">
            <div className="space-y-1">
              <p className="font-semibold text-foreground text-sm">{tr.loc_title}</p>
              <p>{tr.loc1}</p>
              <p>{tr.loc2}</p>
              <a
                href="https://maps.app.goo.gl/58YwPR2BxsYvNFBR8"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-block mt-1"
              >
                {tr.maps}
              </a>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="font-semibold text-foreground text-sm">Sirirak Apartment Songkhla</p>
              <p>{tr.tagline}</p>
              {siteSettings?.contactEmail && <p>{siteSettings.contactEmail}</p>}
            </div>
          </div>
        </footer>
      </main>

      <FloatingPayButton />
    </div>
  );
}

function FloatingPayButton() {
  const [, navigate] = useLocation();
  const [dismissed, setDismissed] = useState(() =>
    typeof window !== "undefined" && localStorage.getItem("pay_btn_dismissed") === "1"
  );

  useEffect(() => {
    if (dismissed) localStorage.setItem("pay_btn_dismissed", "1");
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <div className="fixed bottom-5 right-4 z-50 flex items-start gap-1">
      <button
        onClick={() => navigate("/pay")}
        className="relative flex items-center justify-center px-5 py-3.5 rounded-2xl font-bold text-yellow-200 text-sm leading-tight shadow-[0_5px_0_#7f0000,0_8px_20px_rgba(0,0,0,0.45)] active:shadow-[0_1px_0_#7f0000] active:translate-y-[4px] hover:brightness-110 transition-all duration-150 select-none border border-white/10"
        style={{ background: "linear-gradient(160deg,#f00 0%,#c00 50%,#a00 100%)", minWidth: 160 }}
      >
        ผู้พักอาศัยเก่า<br />ชำระเงินค่าเช่าที่นี่
      </button>
      <button
        onClick={() => setDismissed(true)}
        aria-label="ปิด"
        className="w-5 h-5 rounded-full bg-gray-700/80 text-white text-xs flex items-center justify-center hover:bg-gray-900 transition-colors shrink-0 mt-0.5"
      >
        ✕
      </button>
    </div>
  );
}
