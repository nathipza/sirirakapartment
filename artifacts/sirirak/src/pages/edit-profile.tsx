import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X, CheckCircle2, Loader2 } from "lucide-react";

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
    phone: t.phone,
    email: t.email,
    lineId: t.lineId ?? "",
    whatsapp: t.whatsapp ?? "",
    addressHouseNumber: t.addressHouseNumber,
    addressMoo: t.addressMoo ?? "",
    addressSoi: t.addressSoi ?? "",
    addressRoad: t.addressRoad ?? "",
    addressSubdistrict: t.addressSubdistrict ?? "",
    addressDistrict: t.addressDistrict,
    addressProvince: t.addressProvince,
    addressPostalCode: t.addressPostalCode ?? "",
    addressCountry: t.addressCountry,
    emergencyContactName: t.emergencyContactName,
    emergencyContactRelation: t.emergencyContactRelation,
    emergencyContactPhone: t.emergencyContactPhone,
    coResidentFirstName: t.coResidentFirstName ?? "",
    coResidentLastName: t.coResidentLastName ?? "",
    paymentDepositAmount: t.paymentDepositAmount ?? "",
    paymentAdvanceAmount: t.paymentAdvanceAmount ?? "",
    paymentRentAmount: t.paymentRentAmount ?? "",
    paymentOtherAmount: t.paymentOtherAmount ?? "",
  };
}

function formatThaiDateTime(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function apiSelfAuth(name: string, idCardLast4: string): Promise<string> {
  const res = await fetch("/api/tenants/self-auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, idCardLast4 }),
  });
  const data = (await res.json()) as { token?: string; error?: string };
  if (!res.ok) throw new Error(data.error ?? "เกิดข้อผิดพลาด");
  return data.token!;
}

async function apiGetSelf(token: string): Promise<TenantSelf> {
  const res = await fetch("/api/tenants/self", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as TenantSelf & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "เกิดข้อผิดพลาด");
  return data;
}

async function apiPutSelf(token: string, form: FormState): Promise<TenantSelf> {
  const res = await fetch("/api/tenants/self", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(form),
  });
  const data = (await res.json()) as TenantSelf & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "เกิดข้อผิดพลาด");
  return data;
}

export default function EditProfilePage() {
  const [, navigate] = useLocation();

  const [authState, setAuthState] = useState<"login" | "loading" | "editing" | "saving">("login");
  const [loginName, setLoginName] = useState("");
  const [loginLast4, setLoginLast4] = useState("");
  const [loginError, setLoginError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [tenant, setTenant] = useState<TenantSelf | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return;
    setAuthState("loading");
    apiGetSelf(token)
      .then((t) => {
        setTenant(t);
        setForm(tenantToForm(t));
        setAuthState("editing");
      })
      .catch(() => {
        sessionStorage.removeItem(TOKEN_KEY);
        setAuthState("login");
      });
  }, []);

  function exit() {
    sessionStorage.removeItem(TOKEN_KEY);
    navigate("/");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (!loginName.trim() || !loginLast4.trim()) {
      setLoginError("กรุณากรอกข้อมูลให้ครบถ้วน");
      return;
    }
    setAuthState("loading");
    try {
      const token = await apiSelfAuth(loginName.trim(), loginLast4.trim());
      sessionStorage.setItem(TOKEN_KEY, token);
      const t = await apiGetSelf(token);
      setTenant(t);
      setForm(tenantToForm(t));
      setAuthState("editing");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
      setAuthState("login");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaveError("");
    setAuthState("saving");
    const token = sessionStorage.getItem(TOKEN_KEY) ?? "";
    try {
      const updated = await apiPutSelf(token, form);
      setTenant(updated);
      setForm(tenantToForm(updated));
      setAuthState("editing");
      setShowSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
      setAuthState("editing");
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(TOKEN_KEY);
    setShowSuccess(false);
    window.close();
    navigate("/");
  }

  function setField(key: keyof FormState, value: string) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="relative w-full">
        <img src="/cover.jpeg" alt="Sirirak Apartment" className="w-full max-h-48 object-cover" />
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4">
          <p className="text-sm font-semibold">แก้ไขข้อมูลส่วนตัว</p>
          <p className="text-xs opacity-75">หอพักศิริรักษ์ สงขลา</p>
        </div>
      </div>

      {/* ── Login state ─────────────────────────────────────── */}
      {(authState === "login" || (authState === "loading" && !tenant)) && (
        <div className="max-w-md mx-auto px-4 pt-8">
          <div className="bg-white rounded-xl shadow-sm border p-6 space-y-5">
            <div>
              <h1 className="text-lg font-bold text-foreground">แก้ไขข้อมูลส่วนตัว</h1>
              <p className="text-sm text-muted-foreground mt-1">โปรดกรอกข้อมูลดังต่อไปนี้</p>
            </div>

            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-name">
                  ชื่อและนามสกุล{" "}
                  <span className="text-destructive font-normal text-xs">(ไม่ต้องใส่ นาย,นางสาว,นาง)</span>
                </Label>
                <Input
                  id="login-name"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder=""
                  disabled={authState === "loading"}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="login-last4">เลขบัตรประชาชน 4 ตัวสุดท้าย</Label>
                <Input
                  id="login-last4"
                  value={loginLast4}
                  onChange={(e) => setLoginLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder=""
                  maxLength={4}
                  inputMode="numeric"
                  disabled={authState === "loading"}
                />
              </div>

              {loginError && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{loginError}</p>
              )}

              <div className="flex gap-3 pt-1">
                <Button type="submit" className="flex-1" disabled={authState === "loading"}>
                  {authState === "loading" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  เข้าระบบ
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={exit} disabled={authState === "loading"}>
                  ยกเลิก
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Loading (after token found) ──────────────────────── */}
      {authState === "loading" && tenant && (
        <div className="flex items-center justify-center pt-24">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* ── Edit form ───────────────────────────────────────── */}
      {(authState === "editing" || authState === "saving") && tenant && form && (
        <div className="max-w-lg mx-auto px-4 pt-6 space-y-6">
          {/* Header + X */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold">แก้ไขข้อมูลส่วนตัว</h1>
              <p className="text-sm text-muted-foreground">
                {tenant.prefix} {tenant.firstName} {tenant.lastName} · ตึก {tenant.building} ห้อง {tenant.roomNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={exit}
              className="p-1.5 rounded-full hover:bg-accent transition-colors mt-0.5"
              aria-label="ออกจากระบบ"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
            {/* ── ข้อมูลการติดต่อ ── */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">ข้อมูลการติดต่อ</h2>

              <div className="space-y-2">
                <Label htmlFor="phone">เบอร์โทรศัพท์ <span className="text-destructive">*</span></Label>
                <Input id="phone" value={form.phone} onChange={(e) => setField("phone", e.target.value)} placeholder="0XX-XXXXXXX" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">อีเมล <span className="text-destructive">*</span></Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setField("email", e.target.value)} placeholder="example@email.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lineId">LINE ID</Label>
                <Input id="lineId" value={form.lineId} onChange={(e) => setField("lineId", e.target.value)} placeholder="LINE ID (ถ้ามี)" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input id="whatsapp" value={form.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} placeholder="เบอร์ WhatsApp (ถ้ามี)" />
              </div>
            </section>

            {/* ── ที่อยู่ปัจจุบัน ── */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">ที่อยู่ปัจจุบัน</h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <Label htmlFor="addrHouseNo">บ้านเลขที่ <span className="text-destructive">*</span></Label>
                  <Input id="addrHouseNo" value={form.addressHouseNumber} onChange={(e) => setField("addressHouseNumber", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrMoo">หมู่</Label>
                  <Input id="addrMoo" value={form.addressMoo} onChange={(e) => setField("addressMoo", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrSoi">ซอย</Label>
                  <Input id="addrSoi" value={form.addressSoi} onChange={(e) => setField("addressSoi", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrRoad">ถนน</Label>
                  <Input id="addrRoad" value={form.addressRoad} onChange={(e) => setField("addressRoad", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrSubdistrict">ตำบล/แขวง</Label>
                  <Input id="addrSubdistrict" value={form.addressSubdistrict} onChange={(e) => setField("addressSubdistrict", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrDistrict">อำเภอ/เขต <span className="text-destructive">*</span></Label>
                  <Input id="addrDistrict" value={form.addressDistrict} onChange={(e) => setField("addressDistrict", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrProvince">จังหวัด <span className="text-destructive">*</span></Label>
                  <Input id="addrProvince" value={form.addressProvince} onChange={(e) => setField("addressProvince", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addrPostal">รหัสไปรษณีย์</Label>
                  <Input id="addrPostal" value={form.addressPostalCode} onChange={(e) => setField("addressPostalCode", e.target.value)} />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="addrCountry">ประเทศ <span className="text-destructive">*</span></Label>
                  <Input id="addrCountry" value={form.addressCountry} onChange={(e) => setField("addressCountry", e.target.value)} />
                </div>
              </div>
            </section>

            {/* ── ผู้ติดต่อฉุกเฉิน ── */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">ผู้ติดต่อฉุกเฉิน</h2>

              <div className="space-y-2">
                <Label htmlFor="emgName">ชื่อ-นามสกุลผู้ติดต่อ <span className="text-destructive">*</span></Label>
                <Input id="emgName" value={form.emergencyContactName} onChange={(e) => setField("emergencyContactName", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emgRelation">ความสัมพันธ์ <span className="text-destructive">*</span></Label>
                <Input id="emgRelation" value={form.emergencyContactRelation} onChange={(e) => setField("emergencyContactRelation", e.target.value)} placeholder="เช่น บิดา, มารดา, พี่สาว" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emgPhone">เบอร์โทรศัพท์ผู้ติดต่อ <span className="text-destructive">*</span></Label>
                <Input id="emgPhone" value={form.emergencyContactPhone} onChange={(e) => setField("emergencyContactPhone", e.target.value)} placeholder="0XX-XXXXXXX" />
              </div>
            </section>

            {/* ── ผู้อยู่ร่วมห้อง ── */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">ผู้อยู่ร่วมห้อง (ถ้ามี)</h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="coFirst">ชื่อ</Label>
                  <Input id="coFirst" value={form.coResidentFirstName} onChange={(e) => setField("coResidentFirstName", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="coLast">นามสกุล</Label>
                  <Input id="coLast" value={form.coResidentLastName} onChange={(e) => setField("coResidentLastName", e.target.value)} />
                </div>
              </div>
            </section>

            {/* ── ยอดชำระเงิน ── */}
            <section className="space-y-4">
              <h2 className="text-base font-semibold border-b pb-2">ยอดชำระเงิน</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="deposit">ค่าประกัน (บาท)</Label>
                  <Input id="deposit" type="number" min="0" value={form.paymentDepositAmount} onChange={(e) => setField("paymentDepositAmount", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="advance">ค่าล่วงหน้า (บาท)</Label>
                  <Input id="advance" type="number" min="0" value={form.paymentAdvanceAmount} onChange={(e) => setField("paymentAdvanceAmount", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rent">ค่าเช่า (บาท)</Label>
                  <Input id="rent" type="number" min="0" value={form.paymentRentAmount} onChange={(e) => setField("paymentRentAmount", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="other">ค่าอื่นๆ (บาท)</Label>
                  <Input id="other" type="number" min="0" value={form.paymentOtherAmount} onChange={(e) => setField("paymentOtherAmount", e.target.value)} />
                </div>
              </div>
            </section>

            {/* ── หมายเหตุ selfEditedAt ── */}
            {tenant.selfEditedAt && (
              <p className="text-xs text-muted-foreground bg-muted rounded-md px-3 py-2">
                หมายเหตุ: ข้อมูลนี้ถูกแก้ไขโดยคุณเมื่อ {formatThaiDateTime(tenant.selfEditedAt)}
              </p>
            )}

            {saveError && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{saveError}</p>
            )}

            <div className="flex gap-3 pt-2 pb-4">
              <Button type="submit" className="flex-1" disabled={authState === "saving"}>
                {authState === "saving" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                บันทึกข้อมูล
              </Button>
              <Button type="button" variant="outline" onClick={exit} disabled={authState === "saving"}>
                ยกเลิก
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ── Success dialog ──────────────────────────────────── */}
      <Dialog open={showSuccess} onOpenChange={() => {}}>
        <DialogContent className="max-w-sm text-center" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="items-center">
            <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-2" />
            <DialogTitle className="text-lg">บันทึกข้อมูลสำเร็จ</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">ข้อมูลของคุณได้รับการอัปเดตเรียบร้อยแล้ว</p>
          <Button className="w-full mt-2 bg-red-700 hover:bg-red-800 text-white" onClick={handleLogout}>
            ออกจากระบบ
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
