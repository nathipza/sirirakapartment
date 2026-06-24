import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { MultiFileUpload } from "@/components/multi-file-upload";
import { useCreateRentPayment } from "@workspace/api-client-react";
import { useLang } from "@/contexts/LanguageContext";
import { LangToggle } from "@/components/lang-toggle";

const T = {
  th: {
    title: "ชำระค่าเช่า",
    subtitle: "สำหรับผู้พักอาศัยเดิม",
    section_resident: "ข้อมูลผู้พัก",
    label_name: "ชื่อ-นามสกุล",
    name_hint: "(ไม่ต้องใส่ นาย,นางสาว,นาง)",
    placeholder_name: "ชื่อ นามสกุล",
    label_phone: "เบอร์โทรศัพท์",
    verify_ok: "✓ พบรายชื่อในระบบ สามารถชำระเงินได้",
    verify_fail: "✗ ไม่พบรายชื่อ หรือยังไม่ได้รับการอนุมัติ",
    section_room: "เลือกห้อง",
    section_building: "เลือกตึก",
    building_prefix: "ตึก",
    section_qr: "QR Code ชำระเงิน — ตึก",
    section_months: "เดือนที่ชำระ",
    year_label: "พ.ศ.",
    section_slips: "อัปโหลดสลิปการโอนเงิน",
    slips_hint: "สูงสุด 5 รูป ขนาดไม่เกิน 15 MB ต่อรูป (JPG, PNG, PDF)",
    btn_cancel: "ยกเลิก",
    btn_pay: "ชำระเงิน",
    btn_checking: "กำลังตรวจสอบ...",
    err_name: "กรุณากรอกชื่อ-นามสกุล",
    err_phone: "กรุณากรอกเบอร์โทรศัพท์",
    err_room: "กรุณาเลือกห้อง",
    err_building: "กรุณาเลือกตึก",
    err_months: "กรุณาเลือกเดือนที่ชำระอย่างน้อย 1 เดือน",
    err_year: "กรุณากรอก พ.ศ.",
    err_slips: "กรุณาอัปโหลดสลิปการโอนเงินอย่างน้อย 1 ใบ",
    qr_alert_title: "📌 แจ้งเตือน",
    qr_alert_body: "กรุณาแนบสลิปการชำระเงินทุกครั้ง",
    qr_alert_ok: "รับทราบ",
    block_title: "⚠️ ไม่สามารถชำระเงินได้",
    block_body: "โปรดตรวจสอบชื่อและนามสกุลของท่านให้ถูกต้อง\nกรณีชื่อและนามสกุลไม่ตรงกับที่ลงทะเบียนหรือไม่มีรายชื่อจะทำให้ไม่สามารถชำระเงินได้\nกรุณาติดต่อผู้ดูแลระบบ",
    block_ok: "ตกลง",
    time_title: "กรุณากรอกเวลาตามสลิปโอนเงิน",
    time_hour: "ชั่วโมง",
    time_minute: "นาที",
    time_cancel: "ยกเลิก",
    time_confirm: "ยืนยันเวลา",
    time_sending: "กำลังส่ง...",
    time_err: "กรุณากรอกเวลา",
    success_title: "ส่งข้อมูลสำเร็จ",
    success_body: "ระบบได้รับข้อมูลการชำระเงินของท่านแล้ว เจ้าหน้าที่จะตรวจสอบและยืนยันให้เร็วที่สุด",
    success_back: "กลับหน้าหลัก",
    err_submit: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
    months: ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"],
  },
  en: {
    title: "Pay Rent",
    subtitle: "For existing residents",
    section_resident: "Resident Info",
    label_name: "Full Name",
    name_hint: "(no title prefix needed)",
    placeholder_name: "First Last",
    label_phone: "Phone Number",
    verify_ok: "✓ Name found in system — you may proceed",
    verify_fail: "✗ Name not found or not yet approved",
    section_room: "Select Room",
    section_building: "Select Building",
    building_prefix: "Building",
    section_qr: "QR Code — Building",
    section_months: "Month(s) to Pay",
    year_label: "Year (B.E.)",
    section_slips: "Upload Transfer Slips",
    slips_hint: "Up to 5 files, max 15 MB each (JPG, PNG, PDF)",
    btn_cancel: "Cancel",
    btn_pay: "Pay",
    btn_checking: "Checking...",
    err_name: "Please enter your full name",
    err_phone: "Please enter your phone number",
    err_room: "Please select a room",
    err_building: "Please select a building",
    err_months: "Please select at least 1 month",
    err_year: "Please enter year (B.E.)",
    err_slips: "Please upload at least 1 transfer slip",
    qr_alert_title: "📌 Notice",
    qr_alert_body: "Please always attach your transfer slip.",
    qr_alert_ok: "OK",
    block_title: "⚠️ Payment not allowed",
    block_body: "Please check your full name carefully.\nIf your name does not match our records or is not registered, payment cannot proceed.\nPlease contact the administrator.",
    block_ok: "OK",
    time_title: "Enter transfer time from your slip",
    time_hour: "Hour",
    time_minute: "Minute",
    time_cancel: "Cancel",
    time_confirm: "Confirm Time",
    time_sending: "Sending...",
    time_err: "Please enter the transfer time",
    success_title: "Submitted Successfully",
    success_body: "We have received your payment information. Our staff will verify and confirm as soon as possible.",
    success_back: "Back to Home",
    err_submit: "An error occurred. Please try again.",
    months: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  },
} as const;

const MONTH_VALUES = ["01","02","03","04","05","06","07","08","09","10","11","12"];
const ROOMS = ["101", "102", "103", "201", "202", "203", "301", "302", "303", "401", "402", "403"];
const CURRENT_YEAR_BE = (new Date().getFullYear() + 543).toString();

type MonthEntry = { month: string; year: string };
type VerifyStatus = "idle" | "checking" | "ok" | "fail";

export default function PayPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { lang } = useLang();
  const tr = T[lang];

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [room, setRoom] = useState("");
  const [building, setBuilding] = useState<"A" | "B" | "">("");
  const [selectedMonths, setSelectedMonths] = useState<MonthEntry[]>([]);
  const [slipPaths, setSlipPaths] = useState<string[]>([]);

  const [showQrAlert, setShowQrAlert] = useState(false);
  const shownQrAlertBuilding = useRef<string>("");

  const [showTimeDialog, setShowTimeDialog] = useState(false);
  const [hour, setHour] = useState("");
  const [minute, setMinute] = useState("");

  const [showSuccess, setShowSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>("idle");
  const [showBlockPopup, setShowBlockPopup] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const createRentPayment = useCreateRentPayment();

  const checkTenantName = useCallback(async (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) { setVerifyStatus("idle"); return; }
    setVerifyStatus("checking");
    try {
      const res = await fetch(`/api/tenants/verify?name=${encodeURIComponent(trimmed)}`);
      if (!res.ok) { setVerifyStatus("fail"); return; }
      const data = (await res.json()) as { verified: boolean };
      setVerifyStatus(data.verified ? "ok" : "fail");
    } catch {
      setVerifyStatus("fail");
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!name.trim()) { setVerifyStatus("idle"); return; }
    setVerifyStatus("checking");
    debounceRef.current = setTimeout(() => { void checkTenantName(name); }, 700);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [name, checkTenantName]);

  function handleBuildingChange(b: "A" | "B") {
    setBuilding(b);
    if (shownQrAlertBuilding.current !== b) {
      shownQrAlertBuilding.current = b;
      setShowQrAlert(true);
    }
  }

  function toggleMonth(value: string) {
    setSelectedMonths((prev) => {
      const exists = prev.find((m) => m.month === value);
      if (exists) return prev.filter((m) => m.month !== value);
      return [...prev, { month: value, year: CURRENT_YEAR_BE }];
    });
  }

  function setMonthYear(value: string, year: string) {
    setSelectedMonths((prev) =>
      prev.map((m) => (m.month === value ? { ...m, year } : m))
    );
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!name.trim()) e["name"] = tr.err_name;
    if (!phone.trim()) e["phone"] = tr.err_phone;
    if (!room) e["room"] = tr.err_room;
    if (!building) e["building"] = tr.err_building;
    if (selectedMonths.length === 0) e["months"] = tr.err_months;
    selectedMonths.forEach((m) => {
      if (!m.year.trim()) e[`year_${m.month}`] = tr.err_year;
    });
    if (slipPaths.length === 0) e["slips"] = tr.err_slips;
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    if (verifyStatus !== "ok") { setShowBlockPopup(true); return; }
    setShowTimeDialog(true);
  }

  function handleConfirmTime() {
    if (!hour || !minute) {
      toast({ title: tr.time_err, variant: "destructive" });
      return;
    }
    const transferTime = `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
    createRentPayment.mutate(
      { data: { name: name.trim(), phone: phone.trim(), building, roomNumber: room, months: JSON.stringify(selectedMonths), transferTime, slipPaths: JSON.stringify(slipPaths) } },
      {
        onSuccess: () => { setShowTimeDialog(false); setShowSuccess(true); },
        onError: (err: unknown) => {
          setShowTimeDialog(false);
          const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
          if (msg?.includes("ไม่พบรายชื่อ") || msg?.includes("อนุมัติ")) {
            setVerifyStatus("fail");
            setShowBlockPopup(true);
          } else {
            toast({ title: tr.err_submit, variant: "destructive" });
          }
        },
      }
    );
  }

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="text-5xl">✅</div>
          <h2 className="text-xl font-bold text-foreground">{tr.success_title}</h2>
          <p className="text-muted-foreground text-sm">{tr.success_body}</p>
          <Button onClick={() => navigate("/")} className="w-full">{tr.success_back}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-12">
      {/* Header */}
      <div className="relative w-full">
        <img src="/cover.jpeg" alt="Sirirak Apartment" className="w-full max-h-48 object-cover" />
        <div className="absolute top-3 right-3">
          <LangToggle />
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">{tr.title}</h1>
          <p className="text-sm text-muted-foreground">{tr.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ข้อมูลผู้พัก */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold border-b pb-2">{tr.section_resident}</h2>
            <div className="space-y-2">
              <Label htmlFor="name">{tr.label_name} <span className="text-destructive">*</span> <span className="text-destructive font-normal text-xs">{tr.name_hint}</span></Label>
              <div className="relative">
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={tr.placeholder_name}
                  className={verifyStatus === "ok" ? "border-green-500 pr-9" : verifyStatus === "fail" ? "border-red-500 pr-9" : "pr-9"}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">
                  {verifyStatus === "checking" && <span className="inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
                  {verifyStatus === "ok" && <span className="text-green-600 font-bold">✓</span>}
                  {verifyStatus === "fail" && <span className="text-red-500 font-bold">✗</span>}
                </div>
              </div>
              {verifyStatus === "ok" && <p className="text-green-600 text-xs">{tr.verify_ok}</p>}
              {verifyStatus === "fail" && name.trim() && <p className="text-red-500 text-xs">{tr.verify_fail}</p>}
              {errors["name"] && <p className="text-destructive text-xs">{errors["name"]}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{tr.label_phone} <span className="text-destructive">*</span></Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0XX-XXXXXXX" inputMode="tel" />
              {errors["phone"] && <p className="text-destructive text-xs">{errors["phone"]}</p>}
            </div>
          </section>

          {/* เลือกห้อง */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">{tr.section_room} <span className="text-destructive">*</span></h2>
            <div className="grid grid-cols-4 gap-2">
              {ROOMS.map((r) => (
                <button key={r} type="button" onClick={() => setRoom(r)}
                  className={`rounded-lg border py-2 text-sm font-medium transition-colors ${room === r ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-accent"}`}>
                  {r}
                </button>
              ))}
            </div>
            {errors["room"] && <p className="text-destructive text-xs">{errors["room"]}</p>}
          </section>

          {/* เลือกตึก */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">{tr.section_building} <span className="text-destructive">*</span></h2>
            <div className="flex gap-3">
              {(["A", "B"] as const).map((b) => (
                <button key={b} type="button" onClick={() => handleBuildingChange(b)}
                  className={`flex-1 rounded-lg border py-3 text-sm font-semibold transition-colors ${building === b ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-accent"}`}>
                  {tr.building_prefix} {b}
                </button>
              ))}
            </div>
            {errors["building"] && <p className="text-destructive text-xs">{errors["building"]}</p>}
          </section>

          {/* QR Code */}
          {building && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold border-b pb-2">{tr.section_qr} {building}</h2>
              <div className="flex justify-center">
                <img src={`/qr-building-${building.toLowerCase()}.jpeg`} alt={`QR Building ${building}`} className="max-w-[240px] w-full rounded-xl border shadow" />
              </div>
            </section>
          )}

          {/* เลือกเดือน */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">{tr.section_months} <span className="text-destructive">*</span></h2>
            <div className="space-y-2">
              {MONTH_VALUES.map((value, idx) => {
                const selected = selectedMonths.find((m) => m.month === value);
                return (
                  <div key={value} className="space-y-1">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={!!selected} onChange={() => toggleMonth(value)} className="w-4 h-4 accent-primary" />
                      <span className="text-sm">{tr.months[idx]}</span>
                      {selected && (
                        <div className="flex items-center gap-1 ml-auto">
                          <span className="text-xs text-muted-foreground">{tr.year_label}</span>
                          <Input value={selected.year} onChange={(e) => setMonthYear(value, e.target.value)} className="w-20 h-7 text-xs" inputMode="numeric" maxLength={4} />
                        </div>
                      )}
                    </label>
                    {errors[`year_${value}`] && <p className="text-destructive text-xs pl-7">{errors[`year_${value}`]}</p>}
                  </div>
                );
              })}
            </div>
            {errors["months"] && <p className="text-destructive text-xs">{errors["months"]}</p>}
          </section>

          {/* อัปโหลดสลิป */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">{tr.section_slips} <span className="text-destructive">*</span></h2>
            <p className="text-xs text-muted-foreground">{tr.slips_hint}</p>
            <MultiFileUpload max={5} value={slipPaths} onChange={setSlipPaths} />
            {errors["slips"] && <p className="text-destructive text-xs">{errors["slips"]}</p>}
          </section>

          {/* ปุ่ม */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" className="flex-1 border-primary text-primary hover:bg-primary/10" onClick={() => navigate("/")}>
              {tr.btn_cancel}
            </Button>
            <Button type="submit" className="flex-1 bg-yellow-400 hover:bg-yellow-500 text-black font-bold" disabled={createRentPayment.isPending || verifyStatus === "checking"}>
              {verifyStatus === "checking" ? tr.btn_checking : tr.btn_pay}
            </Button>
          </div>
        </form>
      </div>

      {/* Popup QR */}
      <Dialog open={showQrAlert} onOpenChange={setShowQrAlert}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader><DialogTitle>{tr.qr_alert_title}</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground">{tr.qr_alert_body}</p>
          <Button onClick={() => setShowQrAlert(false)} className="w-full mt-2">{tr.qr_alert_ok}</Button>
        </DialogContent>
      </Dialog>

      {/* Popup block */}
      <Dialog open={showBlockPopup} onOpenChange={setShowBlockPopup}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader><DialogTitle className="text-red-600">{tr.block_title}</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{tr.block_body}</p>
          <Button onClick={() => setShowBlockPopup(false)} className="w-full mt-2">{tr.block_ok}</Button>
        </DialogContent>
      </Dialog>

      {/* Popup เวลา */}
      <Dialog open={showTimeDialog} onOpenChange={setShowTimeDialog}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>{tr.time_title}</DialogTitle></DialogHeader>
          <div className="flex items-center gap-2 justify-center py-2">
            <div className="space-y-1">
              <Label className="text-xs text-center block">{tr.time_hour}</Label>
              <Input value={hour} onChange={(e) => setHour(e.target.value.replace(/\D/g, "").slice(0, 2))} className="w-16 text-center text-lg font-bold" inputMode="numeric" maxLength={2} placeholder="HH" />
            </div>
            <span className="text-2xl font-bold mt-4">:</span>
            <div className="space-y-1">
              <Label className="text-xs text-center block">{tr.time_minute}</Label>
              <Input value={minute} onChange={(e) => setMinute(e.target.value.replace(/\D/g, "").slice(0, 2))} className="w-16 text-center text-lg font-bold" inputMode="numeric" maxLength={2} placeholder="MM" />
            </div>
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowTimeDialog(false)}>{tr.time_cancel}</Button>
            <Button className="flex-1" onClick={handleConfirmTime} disabled={createRentPayment.isPending}>
              {createRentPayment.isPending ? tr.time_sending : tr.time_confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
