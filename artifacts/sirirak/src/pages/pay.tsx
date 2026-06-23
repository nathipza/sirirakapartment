import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { MultiFileUpload } from "@/components/multi-file-upload";
import { useCreateRentPayment } from "@workspace/api-client-react";

const ROOMS = ["101", "102", "103", "201", "202", "203", "301", "302", "303", "401", "402", "403"];
const MONTHS = [
  { value: "01", label: "มกราคม" },
  { value: "02", label: "กุมภาพันธ์" },
  { value: "03", label: "มีนาคม" },
  { value: "04", label: "เมษายน" },
  { value: "05", label: "พฤษภาคม" },
  { value: "06", label: "มิถุนายน" },
  { value: "07", label: "กรกฎาคม" },
  { value: "08", label: "สิงหาคม" },
  { value: "09", label: "กันยายน" },
  { value: "10", label: "ตุลาคม" },
  { value: "11", label: "พฤศจิกายน" },
  { value: "12", label: "ธันวาคม" },
];

const CURRENT_YEAR_BE = (new Date().getFullYear() + 543).toString();

type MonthEntry = { month: string; year: string };

export default function PayPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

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

  const createRentPayment = useCreateRentPayment();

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
    if (!name.trim()) e["name"] = "กรุณากรอกชื่อ-นามสกุล";
    if (!phone.trim()) e["phone"] = "กรุณากรอกเบอร์โทรศัพท์";
    if (!room) e["room"] = "กรุณาเลือกห้อง";
    if (!building) e["building"] = "กรุณาเลือกตึก";
    if (selectedMonths.length === 0) e["months"] = "กรุณาเลือกเดือนที่ชำระอย่างน้อย 1 เดือน";
    selectedMonths.forEach((m) => {
      if (!m.year.trim()) e[`year_${m.month}`] = "กรุณากรอก พ.ศ.";
    });
    if (slipPaths.length === 0) e["slips"] = "กรุณาอัปโหลดสลิปการโอนเงินอย่างน้อย 1 ใบ";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setShowTimeDialog(true);
  }

  function handleConfirmTime() {
    if (!hour || !minute) {
      toast({ title: "กรุณากรอกเวลา", variant: "destructive" });
      return;
    }
    const hh = hour.padStart(2, "0");
    const mm = minute.padStart(2, "0");
    const transferTime = `${hh}:${mm}`;

    createRentPayment.mutate(
      {
        data: {
          name: name.trim(),
          phone: phone.trim(),
          building,
          roomNumber: room,
          months: JSON.stringify(selectedMonths),
          transferTime,
          slipPaths: JSON.stringify(slipPaths),
        },
      },
      {
        onSuccess: () => {
          setShowTimeDialog(false);
          setShowSuccess(true);
        },
        onError: () => {
          toast({ title: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง", variant: "destructive" });
        },
      }
    );
  }

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="text-5xl">✅</div>
          <h2 className="text-xl font-bold text-foreground">ส่งข้อมูลสำเร็จ</h2>
          <p className="text-muted-foreground text-sm">ระบบได้รับข้อมูลการชำระเงินของท่านแล้ว เจ้าหน้าที่จะตรวจสอบและยืนยันให้เร็วที่สุด</p>
          <Button onClick={() => navigate("/")} className="w-full">กลับหน้าหลัก</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-12">
      {/* Header */}
      <div className="w-full">
        <img src="/cover.jpeg" alt="Sirirak Apartment" className="w-full max-h-48 object-cover" />
      </div>

      <div className="max-w-lg mx-auto px-4 pt-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">ชำระค่าเช่า</h1>
          <p className="text-sm text-muted-foreground">สำหรับผู้พักอาศัยเดิม</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ข้อมูลผู้พัก */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold border-b pb-2">ข้อมูลผู้พัก</h2>
            <div className="space-y-2">
              <Label htmlFor="name">ชื่อ-นามสกุล <span className="text-destructive">*</span></Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อ นามสกุล" />
              {errors["name"] && <p className="text-destructive text-xs">{errors["name"]}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">เบอร์โทรศัพท์ <span className="text-destructive">*</span></Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0XX-XXXXXXX" inputMode="tel" />
              {errors["phone"] && <p className="text-destructive text-xs">{errors["phone"]}</p>}
            </div>
          </section>

          {/* เลือกห้อง */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">เลือกห้อง <span className="text-destructive">*</span></h2>
            <div className="grid grid-cols-4 gap-2">
              {ROOMS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoom(r)}
                  className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                    room === r
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border hover:bg-accent"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {errors["room"] && <p className="text-destructive text-xs">{errors["room"]}</p>}
          </section>

          {/* เลือกตึก */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">เลือกตึก <span className="text-destructive">*</span></h2>
            <div className="flex gap-3">
              {(["A", "B"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => handleBuildingChange(b)}
                  className={`flex-1 rounded-lg border py-3 text-sm font-semibold transition-colors ${
                    building === b
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border hover:bg-accent"
                  }`}
                >
                  ตึก {b}
                </button>
              ))}
            </div>
            {errors["building"] && <p className="text-destructive text-xs">{errors["building"]}</p>}
          </section>

          {/* QR Code */}
          {building && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold border-b pb-2">QR Code ชำระเงิน — ตึก {building}</h2>
              <div className="flex justify-center">
                <img
                  src={`/qr-building-${building.toLowerCase()}.jpeg`}
                  alt={`QR Code ตึก ${building}`}
                  className="max-w-[240px] w-full rounded-xl border shadow"
                />
              </div>
            </section>
          )}

          {/* เลือกเดือน */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">เดือนที่ชำระ <span className="text-destructive">*</span></h2>
            <div className="space-y-2">
              {MONTHS.map(({ value, label }) => {
                const selected = selectedMonths.find((m) => m.month === value);
                return (
                  <div key={value} className="space-y-1">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!selected}
                        onChange={() => toggleMonth(value)}
                        className="w-4 h-4 accent-primary"
                      />
                      <span className="text-sm">{label}</span>
                      {selected && (
                        <div className="flex items-center gap-1 ml-auto">
                          <span className="text-xs text-muted-foreground">พ.ศ.</span>
                          <Input
                            value={selected.year}
                            onChange={(e) => setMonthYear(value, e.target.value)}
                            className="w-20 h-7 text-xs"
                            inputMode="numeric"
                            maxLength={4}
                          />
                        </div>
                      )}
                    </label>
                    {errors[`year_${value}`] && (
                      <p className="text-destructive text-xs pl-7">{errors[`year_${value}`]}</p>
                    )}
                  </div>
                );
              })}
            </div>
            {errors["months"] && <p className="text-destructive text-xs">{errors["months"]}</p>}
          </section>

          {/* อัปโหลดสลิป */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold border-b pb-2">อัปโหลดสลิปการโอนเงิน <span className="text-destructive">*</span></h2>
            <p className="text-xs text-muted-foreground">สูงสุด 5 รูป ขนาดไม่เกิน 15 MB ต่อรูป (JPG, PNG, PDF)</p>
            <MultiFileUpload max={5} value={slipPaths} onChange={setSlipPaths} />
            {errors["slips"] && <p className="text-destructive text-xs">{errors["slips"]}</p>}
          </section>

          {/* ปุ่ม */}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-primary text-primary hover:bg-primary/10"
              onClick={() => navigate("/")}
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-yellow-400 hover:bg-yellow-500 text-black font-bold"
              disabled={createRentPayment.isPending}
            >
              ชำระเงิน
            </Button>
          </div>
        </form>
      </div>

      {/* Popup แจ้งเตือน QR */}
      <Dialog open={showQrAlert} onOpenChange={setShowQrAlert}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader>
            <DialogTitle>📌 แจ้งเตือน</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground">กรุณาแนบสลิปการชำระเงินทุกครั้ง</p>
          <Button onClick={() => setShowQrAlert(false)} className="w-full mt-2">รับทราบ</Button>
        </DialogContent>
      </Dialog>

      {/* Popup กรอกเวลาโอน */}
      <Dialog open={showTimeDialog} onOpenChange={setShowTimeDialog}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>กรุณากรอกเวลาตามสลิปโอนเงิน</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2 justify-center py-2">
            <div className="space-y-1">
              <Label className="text-xs text-center block">ชั่วโมง</Label>
              <Input
                value={hour}
                onChange={(e) => setHour(e.target.value.replace(/\D/g, "").slice(0, 2))}
                className="w-16 text-center text-lg font-bold"
                inputMode="numeric"
                maxLength={2}
                placeholder="HH"
              />
            </div>
            <span className="text-2xl font-bold mt-4">:</span>
            <div className="space-y-1">
              <Label className="text-xs text-center block">นาที</Label>
              <Input
                value={minute}
                onChange={(e) => setMinute(e.target.value.replace(/\D/g, "").slice(0, 2))}
                className="w-16 text-center text-lg font-bold"
                inputMode="numeric"
                maxLength={2}
                placeholder="MM"
              />
            </div>
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowTimeDialog(false)}>
              ยกเลิก
            </Button>
            <Button
              className="flex-1"
              onClick={handleConfirmTime}
              disabled={createRentPayment.isPending}
            >
              {createRentPayment.isPending ? "กำลังส่ง..." : "ยืนยันเวลา"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
