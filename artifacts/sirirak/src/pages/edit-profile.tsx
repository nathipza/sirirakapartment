import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2, Loader2 } from "lucide-react";
import { useLang } from "@/contexts/LanguageContext";
import { LangToggle } from "@/components/lang-toggle";

const T = {
  th: {
    header_title: "แก้ไขข้อมูลส่วนตัว",
    header_sub: "หอพักศิริรักษ์ สงขลา",
    page_title: "แก้ไขข้อมูลส่วนตัว",
    login_prompt: "โปรดกรอกข้อมูลดังต่อไปนี้",
    label_name: "ชื่อและนามสกุล",
    name_hint: "(ไม่ต้องใส่ นาย,นางสาว,นาง)",
    label_last4: "เลขบัตรประชาชน 4 ตัวสุดท้าย",
    btn_login: "เข้าระบบ",
    btn_cancel: "ยกเลิก",
    err_login_empty: "กรุณากรอกข้อมูลให้ครบถ้วน",
    section_contact: "ข้อมูลการติดต่อ",
    label_phone: "เบอร์โทรศัพท์",
    label_email: "อีเมล",
    label_line: "LINE ID",
    placeholder_line: "LINE ID (ถ้ามี)",
    label_whatsapp: "WhatsApp",
    placeholder_whatsapp: "เบอร์ WhatsApp (ถ้ามี)",
    section_address: "ที่อยู่ปัจจุบัน",
    label_house_no: "บ้านเลขที่",
    label_moo: "หมู่",
    label_soi: "ซอย",
    label_road: "ถนน",
    label_subdistrict: "ตำบล/แขวง",
    label_district: "อำเภอ/เขต",
    label_province: "จังหวัด",
    label_postal: "รหัสไปรษณีย์",
    label_country: "ประเทศ",
    section_emergency: "ผู้ติดต่อฉุกเฉิน",
    label_emg_name: "ชื่อ-นามสกุลผู้ติดต่อ",
    label_emg_relation: "ความสัมพันธ์",
    placeholder_emg_relation: "เช่น บิดา, มารดา, พี่สาว",
    label_emg_phone: "เบอร์โทรศัพท์ผู้ติดต่อ",
    section_coresident: "ผู้อยู่ร่วมห้อง (ถ้ามี)",
    co_resident_checkbox: "มีผู้อยู่ร่วมห้อง",
    label_co_first: "ชื่อ",
    label_co_last: "นามสกุล",
    section_payment: "ยอดชำระเงิน",
    label_deposit: "ค่าประกัน (บาท)",
    label_advance: "ค่าล่วงหน้า (บาท)",
    label_rent: "ค่าเช่า (บาท)",
    label_other: "ค่าอื่นๆ (บาท)",
    btn_save: "บันทึกข้อมูล",
    btn_logout: "ออกจากระบบ",
    success_title: "บันทึกข้อมูลสำเร็จ",
    success_body: "ข้อมูลของคุณได้รับการอัปเดตเรียบร้อยแล้ว",
    edited_note: "หมายเหตุ: ข้อมูลนี้ถูกแก้ไขโดยคุณเมื่อ",
    err_generic: "เกิดข้อผิดพลาด กรุณาลองใหม่",
  },
  en: {
    header_title: "Edit Profile",
    header_sub: "Sirirak Apartment Songkhla",
    page_title: "Edit Profile",
    login_prompt: "Please enter the following information",
    label_name: "Full Name",
    name_hint: "(no title prefix needed)",
    label_last4: "Last 4 digits of National ID",
    btn_login: "Sign In",
    btn_cancel: "Cancel",
    err_login_empty: "Please fill in all fields",
    section_contact: "Contact Information",
    label_phone: "Phone Number",
    label_email: "Email",
    label_line: "LINE ID",
    placeholder_line: "LINE ID (if any)",
    label_whatsapp: "WhatsApp",
    placeholder_whatsapp: "WhatsApp number (if any)",
    section_address: "Current Address",
    label_house_no: "House No.",
    label_moo: "Moo",
    label_soi: "Soi",
    label_road: "Road",
    label_subdistrict: "Sub-district",
    label_district: "District",
    label_province: "Province",
    label_postal: "Postal Code",
    label_country: "Country",
    section_emergency: "Emergency Contact",
    label_emg_name: "Contact Name",
    label_emg_relation: "Relationship",
    placeholder_emg_relation: "e.g. Father, Mother, Sibling",
    label_emg_phone: "Contact Phone",
    section_coresident: "Co-resident (if any)",
    co_resident_checkbox: "Has a co-resident",
    label_co_first: "First Name",
    label_co_last: "Last Name",
    section_payment: "Payment Amounts",
    label_deposit: "Deposit (THB)",
    label_advance: "Advance (THB)",
    label_rent: "Rent (THB)",
    label_other: "Other (THB)",
    btn_save: "Save Changes",
    btn_logout: "Sign Out",
    success_title: "Saved Successfully",
    success_body: "Your information has been updated.",
    edited_note: "Note: This profile was last edited by you on",
    err_generic: "An error occurred. Please try again.",
  },
} as const;

const TOKEN_KEY = "sirirak_self_token";

type TenantSelf = {
  id: number;
  prefix: string;
  firstName: string;
  lastName: string;
  idCardNumber: string;
  building: string;
  roomNumber: string;
  phone: string;
  email: string;
  lineId: string | null;
  whatsapp: string | null;
  addressHouseNumber: string;
  addressMoo: string | null;
  addressSoi: string | null;
  addressRoad: string | null;
  addressSubdistrict: string | null;
  addressDistrict: string;
  addressProvince: string;
  addressPostalCode: string | null;
  addressCountry: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  coResidentFirstName: string | null;
  coResidentLastName: string | null;
  paymentDepositAmount: string | null;
  paymentAdvanceAmount: string | null;
  paymentRentAmount: string | null;
  paymentOtherAmount: string | null;
  selfEditedAt: string | null;
};

type FormState = {
  phone: string;
  email: string;
  lineId: string;
  whatsapp: string;
  addressHouseNumber: string;
  addressMoo: string;
  addressSoi: string;
  addressRoad: string;
  addressSubdistrict: string;
  addressDistrict: string;
  addressProvince: string;
  addressPostalCode: string;
  addressCountry: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  coResidentFirstName: string;
  coResidentLastName: string;
  paymentDepositAmount: string;
  paymentAdvanceAmount: string;
  paymentRentAmount: string;
  paymentOtherAmount: string;
};

function tenantToForm(t: TenantSelf): FormState {
  return {
    phone: t.phone, email: t.email, lineId: t.lineId ?? "", whatsapp: t.whatsapp ?? "",
    addressHouseNumber: t.addressHouseNumber, addressMoo: t.addressMoo ?? "",
    addressSoi: t.addressSoi ?? "", addressRoad: t.addressRoad ?? "",
    addressSubdistrict: t.addressSubdistrict ?? "", addressDistrict: t.addressDistrict,
    addressProvince: t.addressProvince, addressPostalCode: t.addressPostalCode ?? "",
    addressCountry: t.addressCountry, emergencyContactName: t.emergencyContactName,
    emergencyContactRelation: t.emergencyContactRelation, emergencyContactPhone: t.emergencyContactPhone,
    coResidentFirstName: t.coResidentFirstName ?? "", coResidentLastName: t.coResidentLastName ?? "",
    paymentDepositAmount: t.paymentDepositAmount ?? "", paymentAdvanceAmount: t.paymentAdvanceAmount ?? "",
    paymentRentAmount: t.paymentRentAmount ?? "", paymentOtherAmount: t.paymentOtherAmount ?? "",
  };
}

function formatThaiDateTime(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "long",
    day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

async function apiSelfAuth(name: string, idCardLast4: string): Promise<string> {
  const res = await fetch("/api/tenants/self-auth", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, idCardLast4 }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok) throw new Error(data.error ?? "เกิดข้อผิดพลาด");
  return data.token!;
}

async function apiGetSelf(token: string): Promise<TenantSelf> {
  const res = await fetch("/api/tenants/self", { headers: { Authorization: `Bearer ${token}` } });
  const data = (await res.json()) as TenantSelf & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "เกิดข้อผิดพลาด");
  return data;
}

async function apiPutSelf(token: string, form: FormState): Promise<TenantSelf> {
  const res = await fetch("/api/tenants/self", {
    method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(form),
  });
  const data = (await res.json()) as TenantSelf & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "เกิดข้อผิดพลาด");
  return data;
}

export default function EditProfilePage() {
  const [, navigate] = useLocation();
  const { lang } = useLang();
  const tr = T[lang];

  const [authState, setAuthState] = useState<"login" | "loading" | "editing" | "saving">("login");
  const [loginName, setLoginName] = useState("");
  const [loginLast4, setLoginLast4] = useState("");
  const [loginError, setLoginError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [tenant, setTenant] = useState<TenantSelf | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [hasCoResident, setHasCoResident] = useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setAuthState("loading");
    apiGetSelf(token)
      .then((t) => { setTenant(t); setForm(tenantToForm(t)); setHasCoResident(!!(t.coResidentFirstName || t.coResidentLastName)); setAuthState("editing"); })
      .catch(() => { sessionStorage.removeItem(TOKEN_KEY); setAuthState("login"); });
  }, []);

  function exit() { sessionStorage.removeItem(TOKEN_KEY); navigate("/"); }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (!loginName.trim() || !loginLast4.trim()) { setLoginError(tr.err_login_empty); return; }
    setAuthState("loading");
    try {
      const token = await apiSelfAuth(loginName.trim(), loginLast4.trim());
      sessionStorage.setItem(TOKEN_KEY, token);
      const t = await apiGetSelf(token);
      setTenant(t); setForm(tenantToForm(t)); setHasCoResident(!!(t.coResidentFirstName || t.coResidentLastName)); setAuthState("editing");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : tr.err_generic);
      setAuthState("login");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaveError(""); setAuthState("saving");
    const token = sessionStorage.getItem(TOKEN_KEY) ?? "";
    try {
      const updated = await apiPutSelf(token, form);
      setTenant(updated); setForm(tenantToForm(updated)); setAuthState("editing"); setShowSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : tr.err_generic);
      setAuthState("editing");
    }
  }

  function handleLogout() { sessionStorage.removeItem(TOKEN_KEY); setShowSuccess(false); window.close(); navigate("/"); }
  function setField(key: keyof FormState, value: string) { setForm((prev) => (prev ? { ...prev, [key]: value } : prev)); }

  return (
    <div className="min-h-screen bg-dots pb-16">
      <div className="relative w-full">
        <img src="/cover.jpeg" alt="Sirirak Apartment" className="w-full max-h-48 object-cover" />
        <div className="absolute top-3 right-3">
          <LangToggle />
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4">
          <p className="text-sm font-semibold">{tr.header_title}</p>
          <p className="text-xs opacity-75">{tr.header_sub}</p>
        </div>
      </div>

      {/* ── Login ── */}
      {(authState === "login" || (authState === "loading" && !tenant)) && (
        <div className="max-w-md mx-auto px-4 pt-8">
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-5">
            <div>
              <h1 className="text-lg font-bold text-foreground">{tr.page_title}</h1>
              <p className="text-sm text-muted-foreground mt-1">{tr.login_prompt}</p>
            </div>
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-name">{tr.label_name} <span className="text-destructive font-normal text-xs">{tr.name_hint}</span></Label>
                <Input id="login-name" value={loginName} onChange={(e) => setLoginName(e.target.value)} disabled={authState === "loading"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-last4">{tr.label_last4}</Label>
                <Input id="login-last4" value={loginLast4} onChange={(e) => setLoginLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} maxLength={4} inputMode="numeric" disabled={authState === "loading"} />
              </div>
              {loginError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{loginError}</p>}
              <div className="flex gap-3 pt-1">
                <Button type="submit" className="flex-1" disabled={authState === "loading"}>
                  {authState === "loading" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {tr.btn_login}
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={exit} disabled={authState === "loading"}>{tr.btn_cancel}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Loading ── */}
      {authState === "loading" && tenant && (
        <div className="flex items-center justify-center pt-24">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* ── Edit form ── */}
      {(authState === "editing" || authState === "saving") && tenant && form && (
        <div className="max-w-lg mx-auto px-4 pt-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold">{tr.page_title}</h1>
              <p className="text-sm text-muted-foreground">
                {tenant.prefix} {tenant.firstName} {tenant.lastName} · {lang === "th" ? "ตึก" : "Building"} {tenant.building} {lang === "th" ? "ห้อง" : "Room"} {tenant.roomNumber}
              </p>
            </div>
            <button type="button" onClick={exit} className="p-1.5 rounded-full hover:bg-accent transition-colors mt-0.5" aria-label={tr.btn_cancel}>
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
            {/* Contact */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_contact}</h2>
              <div className="space-y-2">
                <Label htmlFor="phone">{tr.label_phone} <span className="text-destructive">*</span></Label>
                <Input id="phone" value={form.phone} onChange={(e) => setField("phone", e.target.value)} placeholder="0XX-XXXXXXX" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{tr.label_email} <span className="text-destructive">*</span></Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} placeholder="example@email.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lineId">{tr.label_line}</Label>
                <Input id="lineId" value={form.lineId} onChange={(e) => setField("lineId", e.target.value)} placeholder={tr.placeholder_line} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="whatsapp">{tr.label_whatsapp}</Label>
                <Input id="whatsapp" value={form.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} placeholder={tr.placeholder_whatsapp} />
              </div>
            </section>

            {/* Address */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_address}</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <Label htmlFor="addrHouseNo">{tr.label_house_no} <span className="text-destructive">*</span></Label>
                  <Input id="addrHouseNo" value={form.addressHouseNumber} onChange={(e) => setField("addressHouseNumber", e.target.value)} />
                </div>
                <div className="space-y-2"><Label htmlFor="addrMoo">{tr.label_moo}</Label><Input id="addrMoo" value={form.addressMoo} onChange={(e) => setField("addressMoo", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="addrSoi">{tr.label_soi}</Label><Input id="addrSoi" value={form.addressSoi} onChange={(e) => setField("addressSoi", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="addrRoad">{tr.label_road}</Label><Input id="addrRoad" value={form.addressRoad} onChange={(e) => setField("addressRoad", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="addrSubdistrict">{tr.label_subdistrict}</Label><Input id="addrSubdistrict" value={form.addressSubdistrict} onChange={(e) => setField("addressSubdistrict", e.target.value)} /></div>
                <div className="space-y-2">
                  <Label htmlFor="addrDistrict">{tr.label_district} <span className="text-destructive">*</span></Label>
                  <Input id="addrDistrict" value={form.addressDistrict} onChange={(e) => setField("addressDistrict", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrProvince">{tr.label_province} <span className="text-destructive">*</span></Label>
                  <Input id="addrProvince" value={form.addressProvince} onChange={(e) => setField("addressProvince", e.target.value)} />
                </div>
                <div className="space-y-2"><Label htmlFor="addrPostal">{tr.label_postal}</Label><Input id="addrPostal" value={form.addressPostalCode} onChange={(e) => setField("addressPostalCode", e.target.value)} /></div>
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="addrCountry">{tr.label_country} <span className="text-destructive">*</span></Label>
                  <Input id="addrCountry" value={form.addressCountry} onChange={(e) => setField("addressCountry", e.target.value)} />
                </div>
              </div>
            </section>

            {/* Emergency */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_emergency}</h2>
              <div className="space-y-2">
                <Label htmlFor="emgName">{tr.label_emg_name} <span className="text-destructive">*</span></Label>
                <Input id="emgName" value={form.emergencyContactName} onChange={(e) => setField("emergencyContactName", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emgRelation">{tr.label_emg_relation} <span className="text-destructive">*</span></Label>
                <Input id="emgRelation" value={form.emergencyContactRelation} onChange={(e) => setField("emergencyContactRelation", e.target.value)} placeholder={tr.placeholder_emg_relation} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emgPhone">{tr.label_emg_phone} <span className="text-destructive">*</span></Label>
                <Input id="emgPhone" value={form.emergencyContactPhone} onChange={(e) => setField("emergencyContactPhone", e.target.value)} placeholder="0XX-XXXXXXX" />
              </div>
            </section>

            {/* Co-resident */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_coresident}</h2>
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasCoResident}
                  onChange={(e) => {
                    setHasCoResident(e.target.checked);
                    if (!e.target.checked) {
                      setField("coResidentFirstName", "");
                      setField("coResidentLastName", "");
                    }
                  }}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm font-medium">{tr.co_resident_checkbox}</span>
              </label>
              {hasCoResident && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2"><Label htmlFor="coFirst">{tr.label_co_first}</Label><Input id="coFirst" value={form.coResidentFirstName} onChange={(e) => setField("coResidentFirstName", e.target.value)} autoComplete="new-password" /></div>
                  <div className="space-y-2"><Label htmlFor="coLast">{tr.label_co_last}</Label><Input id="coLast" value={form.coResidentLastName} onChange={(e) => setField("coResidentLastName", e.target.value)} autoComplete="new-password" /></div>
                </div>
              )}
            </section>

            {/* Payment */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_payment}</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label htmlFor="deposit">{tr.label_deposit}</Label><Input id="deposit" type="number" min="0" value={form.paymentDepositAmount} onChange={(e) => setField("paymentDepositAmount", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="advance">{tr.label_advance}</Label><Input id="advance" type="number" min="0" value={form.paymentAdvanceAmount} onChange={(e) => setField("paymentAdvanceAmount", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="rent">{tr.label_rent}</Label><Input id="rent" type="number" min="0" value={form.paymentRentAmount} onChange={(e) => setField("paymentRentAmount", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="other">{tr.label_other}</Label><Input id="other" type="number" min="0" value={form.paymentOtherAmount} onChange={(e) => setField("paymentOtherAmount", e.target.value)} /></div>
              </div>
            </section>

            {tenant.selfEditedAt && (
              <p className="text-xs text-muted-foreground bg-muted rounded-md px-3 py-2">
                {tr.edited_note} {formatThaiDateTime(tenant.selfEditedAt)}
              </p>
            )}
            {saveError && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{saveError}</p>}

            <div className="flex gap-3 pt-2 pb-4">
              <Button type="submit" className="flex-1" disabled={authState === "saving"}>
                {authState === "saving" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {tr.btn_save}
              </Button>
              <Button type="button" variant="outline" onClick={exit} disabled={authState === "saving"}>{tr.btn_cancel}</Button>
            </div>
          </form>
        </div>
      )}

      {/* Success dialog */}
      <Dialog open={showSuccess} onOpenChange={() => {}}>
        <DialogContent className="max-w-sm text-center" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="items-center">
            <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-2" />
            <DialogTitle className="text-lg">{tr.success_title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{tr.success_body}</p>
          <Button className="w-full mt-2 bg-red-700 hover:bg-red-800 text-white" onClick={handleLogout}>{tr.btn_logout}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
