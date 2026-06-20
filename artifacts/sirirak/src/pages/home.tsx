import { useState } from "react";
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
import { CheckCircle2, Settings, BedDouble, Phone, Car } from "lucide-react";
import { Link } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

function HomeNavBar() {
  const { data: settings } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });
  const [taxiOpen, setTaxiOpen] = useState(false);
  const taxiUrl = settings?.taxiUrl?.trim() ?? "";
  const taxiLabel = settings?.taxiLabel?.trim() || "เรียกแท็กซี่บริการผู้พักอาศัย";

  const goTaxi = () => {
    if (!taxiUrl) return;
    window.open(taxiUrl, "_blank", "noopener,noreferrer");
    setTaxiOpen(false);
  };

  return (
    <>
      <nav className="bg-[#FF9900] text-white">
        <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/25">
          <Link href="/rooms">
            <button className="w-full flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium hover:bg-black/10 transition-colors" data-testid="nav-rooms">
              <BedDouble className="w-4 h-4 shrink-0" />
              ดูตัวอย่างห้องพัก
            </button>
          </Link>
          <Link href="/contact">
            <button className="w-full flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium hover:bg-black/10 transition-colors" data-testid="nav-contact">
              <Phone className="w-4 h-4 shrink-0" />
              ติดต่อผู้ดูแลที่พัก
            </button>
          </Link>
          <button
            onClick={() => setTaxiOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium hover:bg-black/10 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            disabled={!taxiUrl}
            data-testid="nav-taxi"
          >
            <Car className="w-4 h-4 shrink-0" />
            {taxiLabel}
          </button>
        </div>
      </nav>

      <Dialog open={taxiOpen} onOpenChange={setTaxiOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>กำลังออกจากเว็บไซต์</DialogTitle>
            <DialogDescription>
              คุณกำลังจะไปยังเว็บไซต์ของพาร์ตเนอร์ภายนอก ต้องการดำเนินการต่อหรือไม่?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setTaxiOpen(false)} data-testid="taxi-cancel">
              ยกเลิก
            </Button>
            <Button onClick={goTaxi} className="bg-[#FF9900] hover:bg-[#e88a00] text-white" data-testid="taxi-confirm">
              ไปยังเว็บไซต์พาร์ตเนอร์
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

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
const ROOMS = Array.from({ length: 10 }, (_, i) => `${i + 101}`);
const DURATIONS = ["1 เดือน", "3 เดือน", "6 เดือน", "12 เดือน"];

export default function Home() {
  const [submitted, setSubmitted] = useState(false);
  const queryClient = useQueryClient();
  const createTenant = useCreateTenant();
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

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center space-y-6 py-16">
          <CheckCircle2 className="w-20 h-20 text-primary mx-auto" />
          <h2 className="text-2xl font-semibold text-foreground">ลงทะเบียนสำเร็จ</h2>
          <p className="text-muted-foreground leading-relaxed">
            ทาง Sirirak Apartment Songkhla ได้รับข้อมูลการลงทะเบียนของท่านเรียบร้อยแล้ว
            เจ้าหน้าที่จะตรวจสอบข้อมูล เอกสาร และสลิปการชำระเงินก่อนทำการยืนยันสิทธิ์เข้าพัก
          </p>
          <div className="bg-secondary rounded-lg p-6 text-left space-y-3">
            <p className="font-medium text-foreground">หากมีข้อสงสัย กรุณาติดต่อ</p>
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
            ลงทะเบียนใหม่
          </Button>
        </div>
      </div>
    );
  }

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
        <div className="absolute top-3 right-3">
          <Link href="/admin">
            <button
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white/80 hover:bg-white text-slate-700 shadow transition-colors backdrop-blur-sm"
              data-testid="button-admin-link"
            >
              <Settings className="w-3.5 h-3.5" />
              ผู้ดูแลระบบ
            </button>
          </Link>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4 text-center">
          <p className="text-xs md:text-sm font-medium tracking-wide">ระบบลงทะเบียนผู้เช่าห้องพักออนไลน์</p>
        </div>
      </header>

      {/* Orange nav bar */}
      <HomeNavBar />

      {/* Form */}
      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-card rounded-lg border border-card-border p-4 mb-6">
          <p className="text-sm text-muted-foreground leading-relaxed">
            กรุณากรอกข้อมูลให้ครบถ้วนเพื่อความสะดวกในการเข้าพักและการทำสัญญาเช่าห้องพัก
            ช่องที่มีเครื่องหมาย <span className="text-destructive font-medium">*</span> จำเป็นต้องกรอก
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

            {/* Section 1 */}
            <section className="space-y-5">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 1 ข้อมูลส่วนตัวผู้เช่า</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="prefix"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>คำนำหน้า <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-prefix">
                            <SelectValue placeholder="เลือก" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="นาย">นาย</SelectItem>
                          <SelectItem value="นาง">นาง</SelectItem>
                          <SelectItem value="นางสาว">นางสาว</SelectItem>
                          <SelectItem value="อื่นๆ">อื่นๆ</SelectItem>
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
                      <FormLabel>ชื่อจริง <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="ชื่อจริง" {...field} data-testid="input-firstName" />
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
                      <FormLabel>นามสกุล <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="นามสกุล" {...field} data-testid="input-lastName" />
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
                    <FormLabel>เลขบัตรประชาชน หรือเลขหนังสือเดินทาง <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="เลขบัตรประชาชน / หนังสือเดินทาง" {...field} data-testid="input-idCardNumber" />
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
                      <FormLabel>วันเดือนปีเกิด <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-birthDate" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <Label>อายุ (คำนวณอัตโนมัติ)</Label>
                  <Input
                    value={birthDate ? `${age} ปี` : ""}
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
                      <FormLabel>สัญชาติ <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="สัญชาติ" {...field} data-testid="input-nationality" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">อัปโหลดเอกสาร</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="idCardImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>รูปบัตรประชาชน</FormLabel>
                        <FileUpload
                          label="อัปโหลดรูปบัตรประชาชน"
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
                        <FormLabel>รูปสำเนาทะเบียนบ้าน</FormLabel>
                        <FileUpload
                          label="อัปโหลดสำเนาทะเบียนบ้าน"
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
                        <FormLabel>รูปหนังสือเดินทาง (เฉพาะชาวต่างชาติ)</FormLabel>
                        <FileUpload
                          label="อัปโหลดหนังสือเดินทาง"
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
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 2 ข้อมูลการติดต่อ</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>เบอร์โทรศัพท์ <span className="text-destructive">*</span></FormLabel>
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
                      <FormLabel>อีเมล <span className="text-destructive">*</span></FormLabel>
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
                      <FormLabel>LINE ID (ไม่บังคับ)</FormLabel>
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
                      <FormLabel>WhatsApp (ไม่บังคับ)</FormLabel>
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
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 3 ที่อยู่ปัจจุบัน</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="addressHouseNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>บ้านเลขที่ <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="บ้านเลขที่" {...field} data-testid="input-addressHouseNumber" />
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
                      <FormLabel>หมู่</FormLabel>
                      <FormControl>
                        <Input placeholder="หมู่" {...field} data-testid="input-addressMoo" />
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
                      <FormLabel>ซอย</FormLabel>
                      <FormControl>
                        <Input placeholder="ซอย" {...field} data-testid="input-addressSoi" />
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
                      <FormLabel>ถนน</FormLabel>
                      <FormControl>
                        <Input placeholder="ถนน" {...field} data-testid="input-addressRoad" />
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
                      <FormLabel>ตำบล</FormLabel>
                      <FormControl>
                        <Input placeholder="ตำบล" {...field} data-testid="input-addressSubdistrict" />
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
                      <FormLabel>อำเภอ <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="อำเภอ" {...field} data-testid="input-addressDistrict" />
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
                      <FormLabel>จังหวัด <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="จังหวัด" {...field} data-testid="input-addressProvince" />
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
                      <FormLabel>รหัสไปรษณีย์</FormLabel>
                      <FormControl>
                        <Input placeholder="รหัสไปรษณีย์" {...field} data-testid="input-addressPostalCode" />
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
                      <FormLabel>ประเทศ <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="ประเทศ" {...field} data-testid="input-addressCountry" />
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
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 4 ผู้ติดต่อฉุกเฉิน</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="emergencyContactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ชื่อ-นามสกุล <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="ชื่อ-นามสกุล" {...field} data-testid="input-emergencyContactName" />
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
                      <FormLabel>ความสัมพันธ์ <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="เช่น บิดา, มารดา, พี่, น้อง" {...field} data-testid="input-emergencyContactRelation" />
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
                      <FormLabel>เบอร์โทรศัพท์ <span className="text-destructive">*</span></FormLabel>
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
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 5 ข้อมูลการเช่าห้องพัก</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="building"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>เลือกอาคาร <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-building">
                            <SelectValue placeholder="เลือกอาคาร" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {BUILDINGS.map((b) => (
                            <SelectItem key={b} value={b}>{b}</SelectItem>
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
                      <FormLabel>เลือกหมายเลขห้อง <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-roomNumber">
                            <SelectValue placeholder="เลือกห้อง" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {ROOMS.map((r) => (
                            <SelectItem key={r} value={r}>ห้อง {r}</SelectItem>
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
                      <FormLabel>วันที่ต้องการเข้าอยู่ <span className="text-destructive">*</span></FormLabel>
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
                      <FormLabel>ระยะเวลาการเช่า <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-rentalDuration">
                            <SelectValue placeholder="เลือกระยะเวลา" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {DURATIONS.map((d) => (
                            <SelectItem key={d} value={d}>{d}</SelectItem>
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
                    <FormLabel>สูบบุหรี่หรือไม่ <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={(v) => field.onChange(v === "true")}
                        value={field.value ? "true" : "false"}
                        className="flex gap-6 mt-1"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="true" id="smoking-yes" data-testid="radio-smoking-yes" />
                          <Label htmlFor="smoking-yes">ใช่</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="false" id="smoking-no" data-testid="radio-smoking-no" />
                          <Label htmlFor="smoking-no">ไม่ใช่</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">อัปโหลดเพิ่มเติม (ถ้ามี)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="carRegistrationImagePath"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>รูปทะเบียนรถยนต์</FormLabel>
                        <FileUpload
                          label="อัปโหลดทะเบียนรถยนต์"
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
                        <FormLabel>รูปทะเบียนรถจักรยานยนต์</FormLabel>
                        <FileUpload
                          label="อัปโหลดทะเบียนรถจักรยานยนต์"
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
                <h2 className="text-base font-semibold text-foreground">หมวดที่ 6 การชำระเงิน</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="depositSlipPath"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>สลิปเงินมัดจำ <span className="text-destructive">*</span></FormLabel>
                      <FileUpload
                        label="อัปโหลดสลิปเงินมัดจำ"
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
                  name="rentSlipPath"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>สลิปค่าเช่ารายเดือน</FormLabel>
                      <FileUpload
                        label="อัปโหลดสลิปค่าเช่า"
                        value={field.value}
                        onUploadSuccess={(path) => field.onChange(path)}
                        onRemove={() => field.onChange(null)}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </section>

            {/* Consents */}
            <section className="space-y-4">
              <div className="border-b border-border pb-2">
                <h2 className="text-base font-semibold text-foreground">การยินยอมทางกฎหมาย</h2>
              </div>
              <div className="bg-secondary rounded-lg p-5 space-y-4">
                {[
                  { name: "consentPrivacy" as const, label: "ยินยอมให้ Sirirak Apartment Songkhla เก็บ รวบรวม และใช้ข้อมูลส่วนบุคคล" },
                  { name: "consentRentalAgreement" as const, label: "ยอมรับข้อตกลงการเช่าห้องพัก" },
                  { name: "consentRefundPolicy" as const, label: "ยอมรับเงื่อนไขการคืนเงินประกัน" },
                  { name: "consentRules" as const, label: "ยอมรับกฎระเบียบของหอพัก" },
                ].map(({ name, label }) => (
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
                            data-testid={`checkbox-${name}`}
                            className="mt-0.5"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="font-normal text-foreground cursor-pointer">{label}</FormLabel>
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
                  {(createTenant.error as any)?.data?.error || "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง"}
                </p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold"
              disabled={!allConsents || createTenant.isPending}
              data-testid="button-submit"
            >
              {createTenant.isPending ? "กำลังส่งข้อมูล..." : "ลงทะเบียนเข้าพัก"}
            </Button>
          </form>
        </Form>

        {/* Partners */}
        <section className="mt-12 pt-8 border-t border-border">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-1 h-5 bg-primary rounded-full shrink-0" />
            <h2 className="text-base font-semibold text-foreground">พาร์ตเนอร์ของเรา</h2>
            <span className="text-xs text-muted-foreground ml-1">บริการที่แนะนำสำหรับผู้พักอาศัย</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Southern Taxi */}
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
                <span className="text-xs text-primary font-medium shrink-0">เยี่ยมชม →</span>
              </div>
            </a>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-12 pt-8 border-t border-border space-y-6">
          {/* Map */}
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

          {/* Location & contact */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground pb-2">
            <div className="space-y-1">
              <p className="font-semibold text-foreground text-sm">📍 ที่ตั้งหอพัก</p>
              <p>17 หอพักศิริรักษ์ 5 ถนนราษฎร์อุทิศ 1</p>
              <p>ตำบลบ่อยาง อำเภอเมืองสงขลา สงขลา 90000</p>
              <a
                href="https://maps.app.goo.gl/58YwPR2BxsYvNFBR8"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-block mt-1"
              >
                เปิดใน Google Maps →
              </a>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="font-semibold text-foreground text-sm">Sirirak Apartment Songkhla</p>
              <p>ศิริรักษ์ สงขลา หอพักนักศึกษาราคาประหยัด</p>
              {siteSettings?.contactEmail && <p>{siteSettings.contactEmail}</p>}
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
