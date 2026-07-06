import { useState, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getStoredToken } from "@/hooks/use-admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Eye, Pencil, Trash2, Copy, Search, Download, Upload, Lock, Unlock,
  FileText, Printer, ChevronDown, ChevronUp, BarChart3,
} from "lucide-react";

// ─── types ────────────────────────────────────────────────────────────────────

type IERecord = {
  id: number;
  building: string;
  roomNumber: string;
  month: string;
  recordedDate: string;
  depositAmount: number;
  rentAmount: number;
  waterAmount: number;
  electricityAmount: number;
  followupAmount: number;
  outstandingAmount: number;
  otherIncome: number;
  otherExpense: number;
  totalNet: number;
  status: string;
  notes: string | null;
  recordedBy: string;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
};

type Closing = {
  id: number;
  building: string;
  year: number;
  month: number;
  closedBy: string;
  closedAt: string;
};

type AuditLog = {
  id: number;
  recordId: number | null;
  action: string;
  actor: string;
  ip: string | null;
  oldData: string | null;
  newData: string | null;
  createdAt: string;
};

type Dashboard = {
  totalIncome: number;
  totalExpense: number;
  profit: number;
  totalOutstanding: number;
  totalRooms: number;
  paidCount: number;
  unpaidCount: number;
  thisMonthIncome: number;
  thisYearIncome: number;
};

// ─── constants ────────────────────────────────────────────────────────────────

const THAI_MONTHS = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];

const STATUS_LABELS: Record<string, string> = {
  unpaid: "ยังไม่ชำระ",
  partial: "ชำระบางส่วน",
  paid: "ชำระครบแล้ว",
};

const STATUS_COLORS: Record<string, string> = {
  unpaid: "bg-red-100 text-red-800 border-red-200",
  partial: "bg-yellow-100 text-yellow-800 border-yellow-200",
  paid: "bg-green-100 text-green-800 border-green-200",
};

function authHeaders() {
  const token = getStoredToken();
  return { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` };
}

function thb(n: number) {
  return n.toLocaleString("th-TH") + " บาท";
}

function buddhistYear(): number {
  return new Date().getFullYear() + 543;
}

function currentMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear() + 543}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(m: string): string {
  const [y, mo] = m.split("-");
  const idx = Number(mo) - 1;
  return `${THAI_MONTHS[idx] ?? mo} ${y}`;
}

function calcTotal(d: {
  depositAmount: number; rentAmount: number; waterAmount: number;
  electricityAmount: number; followupAmount: number; outstandingAmount: number;
  otherIncome: number; otherExpense: number;
}): number {
  return d.depositAmount + d.rentAmount + d.waterAmount + d.electricityAmount +
    d.followupAmount + d.outstandingAmount + d.otherIncome - d.otherExpense;
}

// generate month options: 2 years back to 1 year forward
function monthOptions(): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [];
  const now = new Date();
  const baseYear = now.getFullYear() + 543 - 2;
  for (let y = baseYear; y <= now.getFullYear() + 543 + 1; y++) {
    for (let m = 1; m <= 12; m++) {
      const val = `${y}-${String(m).padStart(2, "0")}`;
      opts.push({ value: val, label: `${THAI_MONTHS[m - 1]} ${y}` });
    }
  }
  return opts;
}

// ─── fetch helpers ────────────────────────────────────────────────────────────

async function apiFetch<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...opts, headers: { ...authHeaders(), ...(opts?.headers ?? {}) } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ─── empty form state ─────────────────────────────────────────────────────────

type FormState = {
  roomNumber: string;
  month: string;
  recordedDate: string;
  depositAmount: string;
  rentAmount: string;
  waterAmount: string;
  electricityAmount: string;
  followupAmount: string;
  outstandingAmount: string;
  otherIncome: string;
  otherExpense: string;
  status: string;
  notes: string;
};

function emptyForm(building: string): FormState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    roomNumber: "",
    month: currentMonthStr(),
    recordedDate: today,
    depositAmount: "0",
    rentAmount: "0",
    waterAmount: "0",
    electricityAmount: "0",
    followupAmount: "0",
    outstandingAmount: "0",
    otherIncome: "0",
    otherExpense: "0",
    status: "unpaid",
    notes: "",
  };
}

function recordToForm(r: IERecord): FormState {
  return {
    roomNumber: r.roomNumber,
    month: r.month,
    recordedDate: r.recordedDate,
    depositAmount: String(r.depositAmount),
    rentAmount: String(r.rentAmount),
    waterAmount: String(r.waterAmount),
    electricityAmount: String(r.electricityAmount),
    followupAmount: String(r.followupAmount),
    outstandingAmount: String(r.outstandingAmount),
    otherIncome: String(r.otherIncome),
    otherExpense: String(r.otherExpense),
    status: r.status,
    notes: r.notes ?? "",
  };
}

function formToBody(f: FormState, building: string) {
  return {
    building,
    roomNumber: `${f.roomNumber}`,
    month: f.month,
    recordedDate: f.recordedDate,
    depositAmount: Number(f.depositAmount) || 0,
    rentAmount: Number(f.rentAmount) || 0,
    waterAmount: Number(f.waterAmount) || 0,
    electricityAmount: Number(f.electricityAmount) || 0,
    followupAmount: Number(f.followupAmount) || 0,
    outstandingAmount: Number(f.outstandingAmount) || 0,
    otherIncome: Number(f.otherIncome) || 0,
    otherExpense: Number(f.otherExpense) || 0,
    status: f.status,
    notes: f.notes || undefined,
  };
}

// ─── sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge className={`border ${STATUS_COLORS[status] ?? "bg-gray-100 text-gray-700"} hover:opacity-100 text-xs`}>
      {STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

function AmountField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type="number"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-right"
      />
    </div>
  );
}

// ─── record form dialog ───────────────────────────────────────────────────────

function RecordFormDialog({
  building,
  mode,
  initial,
  initialForm,
  onClose,
  onSaved,
}: {
  building: string;
  mode: "add" | "edit";
  initial?: IERecord;
  initialForm?: FormState;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(
    initialForm ?? (initial ? recordToForm(initial) : emptyForm(building))
  );
  const [error, setError] = useState("");

  const set = (k: keyof FormState, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  const preview = calcTotal({
    depositAmount: Number(form.depositAmount) || 0,
    rentAmount: Number(form.rentAmount) || 0,
    waterAmount: Number(form.waterAmount) || 0,
    electricityAmount: Number(form.electricityAmount) || 0,
    followupAmount: Number(form.followupAmount) || 0,
    outstandingAmount: Number(form.outstandingAmount) || 0,
    otherIncome: Number(form.otherIncome) || 0,
    otherExpense: Number(form.otherExpense) || 0,
  });

  const mutate = useMutation({
    mutationFn: async () => {
      const body = formToBody(form, building);
      if (mode === "add") {
        return apiFetch("/api/admin/income-expense/records", { method: "POST", body: JSON.stringify(body) });
      } else {
        return apiFetch(`/api/admin/income-expense/records/${initial!.id}`, { method: "PUT", body: JSON.stringify(body) });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ie-records", building] });
      qc.invalidateQueries({ queryKey: ["ie-dashboard", building] });
      onSaved();
    },
    onError: (err: Error) => setError(err.message),
  });

  const roomDisplay = form.roomNumber ? `${building}-${form.roomNumber}` : `${building}-`;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "เพิ่มข้อมูลรายรับรายจ่าย" : `แก้ไข — ${building}-${initial?.roomNumber}`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2 text-sm">
          {/* Room + Month + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">เลขห้อง</Label>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground font-medium text-sm">{building}-</span>
                <Input
                  placeholder="101"
                  value={form.roomNumber}
                  onChange={(e) => set("roomNumber", e.target.value)}
                />
              </div>
              {form.roomNumber && (
                <p className="text-xs text-primary font-medium">ห้อง: {roomDisplay}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">วันที่บันทึก</Label>
              <Input type="date" value={form.recordedDate} onChange={(e) => set("recordedDate", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">เดือน</Label>
            <Select value={form.month} onValueChange={(v) => set("month", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-60">
                {monthOptions().map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Amounts */}
          <div className="border border-border rounded-md p-3 space-y-3">
            <p className="font-medium text-foreground text-sm">รายรับ</p>
            <div className="grid grid-cols-2 gap-3">
              <AmountField label="ค่าประกัน (บาท)" value={form.depositAmount} onChange={(v) => set("depositAmount", v)} />
              <AmountField label="ค่าเช่า (บาท)" value={form.rentAmount} onChange={(v) => set("rentAmount", v)} />
              <AmountField label="ค่าน้ำ (บาท)" value={form.waterAmount} onChange={(v) => set("waterAmount", v)} />
              <AmountField label="ค่าไฟ (บาท)" value={form.electricityAmount} onChange={(v) => set("electricityAmount", v)} />
              <AmountField label="ค่าติดตามทวงถาม (บาท)" value={form.followupAmount} onChange={(v) => set("followupAmount", v)} />
              <AmountField label="ค่าค้างชำระ (บาท)" value={form.outstandingAmount} onChange={(v) => set("outstandingAmount", v)} />
              <AmountField label="รายรับอื่น ๆ (บาท)" value={form.otherIncome} onChange={(v) => set("otherIncome", v)} />
            </div>
            <p className="font-medium text-foreground text-sm pt-1">รายจ่าย</p>
            <div className="grid grid-cols-2 gap-3">
              <AmountField label="รายจ่ายอื่น ๆ (บาท)" value={form.otherExpense} onChange={(v) => set("otherExpense", v)} />
            </div>
          </div>

          {/* Total preview */}
          <div className={`rounded-md p-3 text-center border ${preview >= 0 ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
            <p className="text-xs text-muted-foreground mb-0.5">ยอดรวมสุทธิ</p>
            <p className={`text-xl font-bold ${preview >= 0 ? "text-green-700" : "text-red-700"}`}>
              {thb(preview)}
            </p>
          </div>

          {/* Status */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">สถานะ</Label>
            <Select value={form.status} onValueChange={(v) => set("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unpaid">ยังไม่ชำระ</SelectItem>
                <SelectItem value="partial">ชำระบางส่วน</SelectItem>
                <SelectItem value="paid">ชำระครบแล้ว</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">หมายเหตุ</Label>
            <Textarea
              placeholder="รายละเอียดเพิ่มเติม เช่น ลูกค้าขอผ่อน, โทรทวงแล้ว, รอชำระวันที่..."
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
            />
          </div>

          {error && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setForm(emptyForm(building))}>รีเซ็ตข้อมูล</Button>
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button onClick={() => mutate.mutate()} disabled={mutate.isPending || !form.roomNumber}>
            {mutate.isPending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── view dialog ──────────────────────────────────────────────────────────────

function ViewDialog({ record, onClose }: { record: IERecord; onClose: () => void }) {
  const rows: [string, string][] = [
    ["ห้อง", `${record.building}-${record.roomNumber}`],
    ["เดือน", monthLabel(record.month)],
    ["วันที่บันทึก", record.recordedDate],
    ["ค่าประกัน", thb(record.depositAmount)],
    ["ค่าเช่า", thb(record.rentAmount)],
    ["ค่าน้ำ", thb(record.waterAmount)],
    ["ค่าไฟ", thb(record.electricityAmount)],
    ["ค่าติดตามทวงถาม", thb(record.followupAmount)],
    ["ค่าค้างชำระ", thb(record.outstandingAmount)],
    ["รายรับอื่น ๆ", thb(record.otherIncome)],
    ["รายจ่ายอื่น ๆ", thb(record.otherExpense)],
    ["ผู้บันทึก", record.recordedBy],
    ["บันทึกเมื่อ", new Date(record.createdAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })],
  ];

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ข้อมูล {record.building}-{record.roomNumber} — {monthLabel(record.month)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 py-2 text-sm">
          {rows.map(([label, val]) => (
            <div key={label} className="flex justify-between border-b border-border pb-1.5">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium text-right">{val}</span>
            </div>
          ))}
          <div className={`mt-2 rounded-md p-3 text-center border ${record.totalNet >= 0 ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
            <p className="text-xs text-muted-foreground mb-0.5">ยอดรวมสุทธิ</p>
            <p className={`text-2xl font-bold ${record.totalNet >= 0 ? "text-green-700" : "text-red-700"}`}>
              {thb(record.totalNet)}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-muted-foreground">สถานะ</span>
            <StatusBadge status={record.status} />
          </div>
          {record.notes && (
            <div className="bg-muted/50 rounded-md p-3">
              <p className="text-xs text-muted-foreground mb-1">หมายเหตุ</p>
              <p className="whitespace-pre-wrap">{record.notes}</p>
            </div>
          )}
          {record.isLocked && (
            <div className="flex items-center gap-2 text-orange-700 bg-orange-50 border border-orange-200 rounded-md px-3 py-2 text-xs">
              <Lock className="w-3.5 h-3.5" /> รายการนี้ถูกล็อก
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── delete confirm dialog ────────────────────────────────────────────────────

function DeleteConfirm({ record, onClose, onDeleted }: { record: IERecord; onClose: () => void; onDeleted: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState("");

  const del = useMutation({
    mutationFn: () => apiFetch(`/api/admin/income-expense/records/${record.id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ie-records", record.building] });
      qc.invalidateQueries({ queryKey: ["ie-dashboard", record.building] });
      onDeleted();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ยืนยันการลบ</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ต้องการลบข้อมูลห้อง <strong>{record.building}-{record.roomNumber}</strong> เดือน <strong>{monthLabel(record.month)}</strong> หรือไม่?
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={() => del.mutate()} disabled={del.isPending}>
            {del.isPending ? "กำลังลบ..." : "ลบ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── dashboard cards ──────────────────────────────────────────────────────────

function DashboardCards({ building, filterYear, filterMonth }: { building: string; filterYear: string; filterMonth: string }) {
  const { data } = useQuery<Dashboard>({
    queryKey: ["ie-dashboard", building, filterYear, filterMonth],
    queryFn: () => {
      const p = new URLSearchParams({ building });
      if (filterYear) p.set("year", filterYear);
      if (filterMonth) p.set("month", filterMonth);
      return apiFetch(`/api/admin/income-expense/dashboard?${p}`);
    },
  });

  const d = data;
  if (!d) return null;

  const cards = [
    { label: "รายรับรวม", value: thb(d.totalIncome), color: "bg-green-50 border-green-200 text-green-700" },
    { label: "รายจ่ายรวม", value: thb(d.totalExpense), color: "bg-red-50 border-red-200 text-red-700" },
    { label: d.profit >= 0 ? "กำไร" : "ขาดทุน", value: thb(Math.abs(d.profit)), color: d.profit >= 0 ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-orange-50 border-orange-200 text-orange-700" },
    { label: "ยอดค้างชำระ", value: thb(d.totalOutstanding), color: "bg-yellow-50 border-yellow-200 text-yellow-700" },
    { label: "จำนวนรายการ", value: `${d.totalRooms} รายการ`, color: "bg-gray-50 border-gray-200 text-gray-700" },
    { label: "ชำระครบ", value: `${d.paidCount} รายการ`, color: "bg-green-50 border-green-200 text-green-700" },
    { label: "ค้างชำระ", value: `${d.unpaidCount} รายการ`, color: "bg-red-50 border-red-200 text-red-700" },
    { label: "รายรับเดือนนี้", value: thb(d.thisMonthIncome), color: "bg-purple-50 border-purple-200 text-purple-700" },
    { label: "รายรับปีนี้", value: thb(d.thisYearIncome), color: "bg-indigo-50 border-indigo-200 text-indigo-700" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-lg border p-3 ${c.color}`}>
          <p className="text-xs opacity-80 leading-tight">{c.label}</p>
          <p className="font-bold text-sm mt-0.5 leading-tight">{c.value}</p>
        </div>
      ))}
    </div>
  );
}

// ─── closing manager ──────────────────────────────────────────────────────────

function ClosingManager({ building, onClose }: { building: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [closeYear, setCloseYear] = useState(String(buddhistYear()));
  const [closeMonth, setCloseMonth] = useState(String(new Date().getMonth() + 1));
  const [error, setError] = useState("");

  const { data } = useQuery<{ closings: Closing[] }>({
    queryKey: ["ie-closings", building],
    queryFn: () => apiFetch(`/api/admin/income-expense/closings?building=${building}`),
  });

  const closeMut = useMutation({
    mutationFn: () =>
      apiFetch("/api/admin/income-expense/closings", {
        method: "POST",
        body: JSON.stringify({ building, year: Number(closeYear), month: Number(closeMonth) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ie-closings", building] });
      qc.invalidateQueries({ queryKey: ["ie-records", building] });
      setError("");
    },
    onError: (err: Error) => setError(err.message),
  });

  const unlockMut = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/admin/income-expense/closings/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ie-closings", building] });
      qc.invalidateQueries({ queryKey: ["ie-records", building] });
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ปิดงวดรายเดือน — ตึก {building}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground text-xs">เมื่อปิดงวดแล้ว ข้อมูลของเดือนนั้นจะถูกล็อก ไม่สามารถเพิ่ม/แก้ไข/ลบได้ จนกว่าจะปลดล็อก</p>
          <div className="flex gap-2 items-end">
            <div className="space-y-1 flex-1">
              <Label className="text-xs text-muted-foreground">ปี พ.ศ.</Label>
              <Input value={closeYear} onChange={(e) => setCloseYear(e.target.value)} placeholder="2569" />
            </div>
            <div className="space-y-1 flex-1">
              <Label className="text-xs text-muted-foreground">เดือน</Label>
              <Select value={closeMonth} onValueChange={setCloseMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {THAI_MONTHS.map((m, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => closeMut.mutate()} disabled={closeMut.isPending} className="shrink-0">
              <Lock className="w-4 h-4 mr-1" />
              ปิดงวด
            </Button>
          </div>
          {error && <p className="text-destructive text-xs">{error}</p>}
          <div className="border border-border rounded-md overflow-hidden">
            <p className="bg-muted px-3 py-2 text-xs font-medium">งวดที่ปิดแล้ว</p>
            {(data?.closings ?? []).length === 0 ? (
              <p className="px-3 py-4 text-center text-muted-foreground text-xs">ยังไม่มีงวดที่ปิด</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left px-3 py-2 font-medium">เดือน</th>
                    <th className="text-left px-3 py-2 font-medium">ปิดโดย</th>
                    <th className="text-right px-3 py-2 font-medium">ปลดล็อก</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.closings ?? []).map((c) => (
                    <tr key={c.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">{THAI_MONTHS[c.month - 1]} {c.year}</td>
                      <td className="px-3 py-2 text-muted-foreground">{c.closedBy}</td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => unlockMut.mutate(c.id)}>
                          <Unlock className="w-3 h-3 mr-1" />
                          ปลดล็อก
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── audit logs dialog ────────────────────────────────────────────────────────

function AuditLogsDialog({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useQuery<{ logs: AuditLog[] }>({
    queryKey: ["ie-logs"],
    queryFn: () => apiFetch("/api/admin/income-expense/logs?limit=200"),
  });

  const actionLabel = (a: string) => ({
    create: "➕ สร้าง",
    update: "✏️ แก้ไข",
    delete: "🗑️ ลบ",
    close_period: "🔒 ปิดงวด",
    unlock_period: "🔓 ปลดล็อก",
    backup: "📥 Backup",
    restore: "📤 Restore",
  }[a] ?? a);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ประวัติการเปลี่ยนแปลง (Audit Log)</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <p className="text-center py-6 text-muted-foreground text-sm">กำลังโหลด...</p>
        ) : (
          <div className="border border-border rounded-md overflow-hidden text-xs">
            <table className="w-full">
              <thead>
                <tr className="bg-muted border-b border-border">
                  <th className="text-left px-3 py-2 font-medium">เวลา</th>
                  <th className="text-left px-3 py-2 font-medium">การดำเนินการ</th>
                  <th className="text-left px-3 py-2 font-medium">ผู้ใช้งาน</th>
                  <th className="text-left px-3 py-2 font-medium">ID</th>
                </tr>
              </thead>
              <tbody>
                {(data?.logs ?? []).map((l) => (
                  <tr key={l.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                    <td className="px-3 py-1.5 text-muted-foreground whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short" })}
                    </td>
                    <td className="px-3 py-1.5">{actionLabel(l.action)}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{l.actor}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{l.recordId ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── combined summary dialog ──────────────────────────────────────────────────

function CombinedSummaryDialog({ onClose }: { onClose: () => void }) {
  const { data: dA } = useQuery<Dashboard>({
    queryKey: ["ie-dashboard", "A", "", ""],
    queryFn: () => apiFetch("/api/admin/income-expense/dashboard?building=A"),
  });
  const { data: dB } = useQuery<Dashboard>({
    queryKey: ["ie-dashboard", "B", "", ""],
    queryFn: () => apiFetch("/api/admin/income-expense/dashboard?building=B"),
  });

  const combined = dA && dB ? {
    totalIncome: dA.totalIncome + dB.totalIncome,
    totalExpense: dA.totalExpense + dB.totalExpense,
    profit: dA.profit + dB.profit,
    totalOutstanding: dA.totalOutstanding + dB.totalOutstanding,
    paidCount: dA.paidCount + dB.paidCount,
    unpaidCount: dA.unpaidCount + dB.unpaidCount,
    thisMonthIncome: (dA.thisMonthIncome ?? 0) + (dB.thisMonthIncome ?? 0),
    thisYearIncome: (dA.thisYearIncome ?? 0) + (dB.thisYearIncome ?? 0),
  } : null;

  const rows = (label: string, d?: Dashboard) => [
    ["รายรับรวม", d ? thb(d.totalIncome) : "—"],
    ["รายจ่ายรวม", d ? thb(d.totalExpense) : "—"],
    [d && d.profit >= 0 ? "กำไร" : "ขาดทุน", d ? thb(Math.abs(d.profit)) : "—"],
    ["ยอดค้างชำระ", d ? thb(d.totalOutstanding) : "—"],
    ["รายรับเดือนนี้", d ? thb(d.thisMonthIncome) : "—"],
    ["รายรับปีนี้", d ? thb(d.thisYearIncome) : "—"],
  ] as [string, string][];

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>สรุปกำไร/ขาดทุน — ทุกตึก</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-3 gap-3">
            {(["ตึก A", "ตึก B", "รวมทั้งหมด"] as const).map((col, i) => {
              const d = i === 0 ? dA : i === 1 ? dB : combined;
              const theRows = rows(col, d as Dashboard | undefined);
              return (
                <div key={col} className="border border-border rounded-md overflow-hidden">
                  <p className={`font-semibold text-sm px-3 py-2 ${i === 2 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{col}</p>
                  {theRows.map(([label, val]) => (
                    <div key={label} className="flex justify-between px-3 py-1.5 border-b border-border last:border-0 text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium">{val}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── backup/restore ───────────────────────────────────────────────────────────

function BackupRestoreDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [restoreError, setRestoreError] = useState("");
  const [restoreOk, setRestoreOk] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const downloadBackup = async () => {
    const data = await apiFetch<object>("/api/admin/income-expense/backup");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `income-expense-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (file: File) => {
    setRestoreError("");
    setRestoreOk("");
    try {
      const text = await file.text();
      const json = JSON.parse(text) as unknown;
      const result = await apiFetch<{ ok: boolean; insertedRecords: number; insertedClosings: number }>(
        "/api/admin/income-expense/restore",
        { method: "POST", body: JSON.stringify(json) }
      );
      setRestoreOk(`Restore สำเร็จ: เพิ่ม ${result.insertedRecords} รายการ, ${result.insertedClosings} งวด`);
      qc.invalidateQueries({ queryKey: ["ie-records"] });
      qc.invalidateQueries({ queryKey: ["ie-dashboard"] });
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : "Restore ล้มเหลว");
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Backup / Restore</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="border border-border rounded-md p-4 space-y-2">
            <p className="font-medium">📥 Backup (Export)</p>
            <p className="text-xs text-muted-foreground">ดาวน์โหลดข้อมูลทั้งหมดเป็นไฟล์ JSON สำหรับสำรองข้อมูล</p>
            <Button variant="outline" className="w-full" onClick={downloadBackup}>
              <Download className="w-4 h-4 mr-2" />
              ดาวน์โหลด Backup (.json)
            </Button>
          </div>
          <div className="border border-border rounded-md p-4 space-y-2">
            <p className="font-medium">📤 Restore (Import)</p>
            <p className="text-xs text-muted-foreground">นำเข้าข้อมูลจากไฟล์ JSON ที่ Backup ไว้ (ข้อมูลจะถูกเพิ่มเข้า ไม่ใช่แทนที่)</p>
            <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
              <Upload className="w-4 h-4 mr-2" />
              เลือกไฟล์ Backup (.json)
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleRestore(f);
              }}
            />
            {restoreOk && <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded px-2 py-1">{restoreOk}</p>}
            {restoreError && <p className="text-xs text-destructive">{restoreError}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── CSV export ───────────────────────────────────────────────────────────────

function exportCsv(records: IERecord[], building: string) {
  const headers = ["ห้อง","เดือน","วันที่บันทึก","ค่าประกัน","ค่าเช่า","ค่าน้ำ","ค่าไฟ","ค่าติดตาม","ค่าค้างชำระ","รายรับอื่น","รายจ่ายอื่น","ยอดรวมสุทธิ","สถานะ","หมายเหตุ","ผู้บันทึก"];
  const rows = records.map((r) => [
    `${r.building}-${r.roomNumber}`,
    monthLabel(r.month),
    r.recordedDate,
    r.depositAmount, r.rentAmount, r.waterAmount, r.electricityAmount,
    r.followupAmount, r.outstandingAmount, r.otherIncome, r.otherExpense,
    r.totalNet,
    STATUS_LABELS[r.status] ?? r.status,
    r.notes ?? "",
    r.recordedBy,
  ]);
  const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `รายรับรายจ่าย-ตึก${building}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── main building section ────────────────────────────────────────────────────

function BuildingSection({ building }: { building: "A" | "B" }) {
  const qc = useQueryClient();

  // filters
  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterRoom, setFilterRoom] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "room">("date");
  const [showDash, setShowDash] = useState(true);

  // dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [copyData, setCopyData] = useState<FormState | null>(null);
  const [editRecord, setEditRecord] = useState<IERecord | null>(null);
  const [viewRecord, setViewRecord] = useState<IERecord | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<IERecord | null>(null);
  const [closingOpen, setClosingOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  // query
  const params = new URLSearchParams({ building });
  if (search) params.set("search", search);
  if (filterMonth) params.set("month", filterMonth);
  if (filterYear) params.set("year", filterYear);
  if (filterStatus && filterStatus !== "all") params.set("status", filterStatus);
  if (filterRoom) params.set("room", filterRoom);
  if (sortBy) params.set("sortBy", sortBy);

  const { data, isLoading } = useQuery<{ records: IERecord[] }>({
    queryKey: ["ie-records", building, search, filterMonth, filterYear, filterStatus, filterRoom, sortBy],
    queryFn: () => apiFetch(`/api/admin/income-expense/records?${params}`),
  });

  const records = data?.records ?? [];

  const copyRecord = (r: IERecord) => {
    const copy = recordToForm(r);
    // reset to today's date, keep all amounts and notes
    copy.recordedDate = new Date().toISOString().slice(0, 10);
    setCopyData(copy);
    setAddOpen(true);
  };

  const yearOptions = (() => {
    const y = buddhistYear();
    return [y - 2, y - 1, y, y + 1].map(String);
  })();

  return (
    <div className="space-y-4">
      {/* Dashboard toggle */}
      <div className="flex items-center justify-between">
        <button
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => setShowDash((v) => !v)}
        >
          <BarChart3 className="w-4 h-4" />
          สรุปภาพรวม
          {showDash ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setSummaryOpen(true)}>
            <BarChart3 className="w-3.5 h-3.5 mr-1" />
            รวมทุกตึก
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setClosingOpen(true)}>
            <Lock className="w-3.5 h-3.5 mr-1" />
            ปิดงวด
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setLogsOpen(true)}>
            <FileText className="w-3.5 h-3.5 mr-1" />
            Log
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => exportCsv(records, building)}>
            <Download className="w-3.5 h-3.5 mr-1" />
            CSV
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5 mr-1" />
            พิมพ์
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setBackupOpen(true)}>
            <Download className="w-3.5 h-3.5 mr-1" />
            Backup
          </Button>
          <Button size="sm" className="h-8 text-xs" onClick={() => { setCopyData(null); setAddOpen(true); }}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            เพิ่มข้อมูล
          </Button>
        </div>
      </div>

      {showDash && <DashboardCards building={building} filterYear={filterYear} filterMonth={filterMonth} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            className="pl-7 h-8 text-xs"
            placeholder="ค้นหาห้อง, หมายเหตุ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Input
          className="h-8 text-xs w-24"
          placeholder="ห้อง"
          value={filterRoom}
          onChange={(e) => setFilterRoom(e.target.value)}
        />
        <Select value={filterYear || "_all"} onValueChange={(v) => setFilterYear(v === "_all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-28"><SelectValue placeholder="ทุกปี" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">ทุกปี</SelectItem>
            {yearOptions.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterMonth || "_all"} onValueChange={(v) => setFilterMonth(v === "_all" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="ทุกเดือน" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">ทุกเดือน</SelectItem>
            {THAI_MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-8 text-xs w-36"><SelectValue placeholder="ทุกสถานะ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกสถานะ</SelectItem>
            <SelectItem value="unpaid">ยังไม่ชำระ</SelectItem>
            <SelectItem value="partial">ชำระบางส่วน</SelectItem>
            <SelectItem value="paid">ชำระครบแล้ว</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as "date" | "room")}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="date">วันที่ล่าสุด</SelectItem>
            <SelectItem value="room">เลขห้อง</SelectItem>
          </SelectContent>
        </Select>
        {(search || filterRoom || filterYear || filterMonth || filterStatus !== "all") && (
          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => {
            setSearch(""); setFilterRoom(""); setFilterYear(""); setFilterMonth(""); setFilterStatus("all");
          }}>ล้างตัวกรอง</Button>
        )}
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted border-b border-border">
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs">ห้อง</th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden sm:table-cell">เดือน</th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden md:table-cell">วันที่บันทึก</th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs">สถานะ</th>
                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs">ยอดรวม</th>
                <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden lg:table-cell">หมายเหตุ</th>
                <th className="text-right px-3 py-2.5 font-medium text-muted-foreground text-xs">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground text-sm">กำลังโหลด...</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-12 text-center text-muted-foreground text-sm">ไม่พบข้อมูล</td></tr>
              ) : records.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-border last:border-0 hover:bg-muted/40 transition-colors"
                >
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    <span className="flex items-center gap-1">
                      {r.building}-{r.roomNumber}
                      {r.isLocked && <Lock className="w-3 h-3 text-orange-500" />}
                    </span>
                    <span className="text-xs text-muted-foreground sm:hidden">{monthLabel(r.month)}</span>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground text-xs whitespace-nowrap hidden sm:table-cell">{monthLabel(r.month)}</td>
                  <td className="px-3 py-2 text-muted-foreground text-xs whitespace-nowrap hidden md:table-cell">{r.recordedDate}</td>
                  <td className="px-3 py-2 whitespace-nowrap"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2 text-right font-medium whitespace-nowrap text-xs">
                    <span className={r.totalNet < 0 ? "text-red-600" : ""}>{r.totalNet.toLocaleString("th-TH")}</span>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground text-xs max-w-[160px] truncate hidden lg:table-cell">
                    {r.notes ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-1">
                      <Button size="icon" variant="outline" className="h-7 w-7 shrink-0" title="ดูข้อมูล" onClick={() => setViewRecord(r)}>
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="outline" className="h-7 w-7 shrink-0 text-blue-600 border-blue-200 hover:bg-blue-50" title="แก้ไข" onClick={() => setEditRecord(r)} disabled={r.isLocked}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="outline" className="h-7 w-7 shrink-0 text-green-600 border-green-200 hover:bg-green-50" title="คัดลอกข้อมูล" onClick={() => copyRecord(r)}>
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10" title="ลบ" onClick={() => setDeleteRecord(r)} disabled={r.isLocked}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-3 py-2 border-t border-border bg-muted/30 text-xs text-muted-foreground">
          {records.length} รายการ
        </div>
      </div>

      {/* dialogs */}
      {addOpen && (
        <RecordFormDialog
          building={building}
          mode="add"
          initialForm={copyData ?? undefined}
          onClose={() => { setAddOpen(false); setCopyData(null); }}
          onSaved={() => { setAddOpen(false); setCopyData(null); }}
        />
      )}
      {editRecord && (
        <RecordFormDialog
          building={building}
          mode="edit"
          initial={editRecord}
          onClose={() => setEditRecord(null)}
          onSaved={() => setEditRecord(null)}
        />
      )}
      {viewRecord && <ViewDialog record={viewRecord} onClose={() => setViewRecord(null)} />}
      {deleteRecord && (
        <DeleteConfirm
          record={deleteRecord}
          onClose={() => setDeleteRecord(null)}
          onDeleted={() => setDeleteRecord(null)}
        />
      )}
      {closingOpen && <ClosingManager building={building} onClose={() => setClosingOpen(false)} />}
      {logsOpen && <AuditLogsDialog onClose={() => setLogsOpen(false)} />}
      {summaryOpen && <CombinedSummaryDialog onClose={() => setSummaryOpen(false)} />}
      {backupOpen && <BackupRestoreDialog onClose={() => setBackupOpen(false)} />}
    </div>
  );
}

// ─── main export ──────────────────────────────────────────────────────────────

export function AdminIncomeExpenseSection() {
  const [building, setBuilding] = useState<"A" | "B">("A");

  return (
    <div className="space-y-4 min-h-[200px]">
      {/* building selector */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground font-medium">ระบบรายรับรายจ่าย — เลือกตึก:</span>
        {(["A", "B"] as const).map((b) => (
          <button
            key={b}
            onClick={() => setBuilding(b)}
            className={[
              "px-5 py-2 rounded-lg font-semibold text-sm border-2 transition-colors",
              building === b
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
            ].join(" ")}
          >
            ตึก {b}
          </button>
        ))}
      </div>

      <BuildingSection key={building} building={building} />
    </div>
  );
}
