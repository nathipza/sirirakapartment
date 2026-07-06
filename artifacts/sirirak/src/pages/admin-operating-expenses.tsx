import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Pencil, Trash2, Eye, Copy, Plus, Download, Printer, ClipboardList, RefreshCw } from "lucide-react";

// ─── constants ─────────────────────────────────────────────────────────────────

const EXPENSE_CATEGORIES = [
  "ค่าเช่าตึก/สถานที่",
  "ค่าจ้างพนักงาน",
  "ค่าน้ำประปา",
  "ค่าไฟฟ้า",
  "ค่าอินเทอร์เน็ต",
  "ค่าซ่อมแซม/บำรุงรักษา",
  "ค่าอุปกรณ์สำนักงาน",
  "ค่าอุปกรณ์ทำความสะอาด",
  "ค่าวัสดุสิ้นเปลือง",
  "ค่าภาษีและอากร",
  "ค่าธรรมเนียมธนาคาร",
  "ค่าโฆษณาประชาสัมพันธ์",
  "ค่าขนส่ง/น้ำมัน",
  "ค่าประกันภัย",
  "อื่น ๆ",
];

const THAI_MONTHS = [
  "มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน",
  "กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม",
];

// ─── types ─────────────────────────────────────────────────────────────────────

type PayerEntry = { name: string; amount: number };

type OERecord = {
  id: number;
  building: string;
  expenseDate: string;
  month: number;
  year: number;
  category: string;
  description: string;
  recipient: string;
  amount: number;
  notes: string | null;
  payers: string | null;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
};

function parsePayers(raw: string | null | undefined): PayerEntry[] {
  if (!raw) return [];
  try { return JSON.parse(raw) as PayerEntry[]; } catch { return []; }
}

type OEDashboard = {
  thisMonthTotal: number;
  thisYearTotal: number;
  allTimeTotal: number;
  count: number;
  latestExpenses: OERecord[];
  byCategory: { category: string; total: number; count: number }[];
};

type OELog = {
  id: number;
  expenseId: number | null;
  action: string;
  actor: string;
  ip: string | null;
  oldData: string | null;
  newData: string | null;
  createdAt: string;
};

type FormState = {
  expenseDate: string;
  month: string;
  year: string;
  category: string;
  description: string;
  recipient: string;
  amount: string;
  notes: string;
  nopChecked: boolean;
  nopAmount: string;
  besChecked: boolean;
  besAmount: string;
};

// ─── helpers ───────────────────────────────────────────────────────────────────

function authHeaders(): HeadersInit {
  const token = localStorage.getItem("sirirak_admin_token");
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

async function apiFetch<T = unknown>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...opts, headers: { ...authHeaders(), ...(opts?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
  return body as T;
}

function formatAmt(n: number | null | undefined): string {
  if (n == null) return "0";
  return Number(n).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function buddhistYear(): number {
  return new Date().getFullYear() + 543;
}

function currentMonth(): number {
  return new Date().getMonth() + 1;
}

function thaiDate(s: string): string {
  if (!s) return "—";
  const parts = s.split("-").map(Number);
  const y = parts[0]; const m = parts[1]; const d = parts[2];
  if (!y || !m || !d) return s;
  return `${d} ${THAI_MONTHS[m - 1] ?? ""} ${y + 543}`;
}

function thaiDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("th-TH", {
      timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short",
    });
  } catch { return iso; }
}

function yearOptions(): string[] {
  const cy = buddhistYear();
  const opts: string[] = [];
  for (let y = cy + 1; y >= cy - 5; y--) opts.push(String(y));
  return opts;
}

// ─── form helpers ──────────────────────────────────────────────────────────────

function emptyForm(): FormState {
  const now = new Date();
  return {
    expenseDate: now.toISOString().slice(0, 10),
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear() + 543),
    category: EXPENSE_CATEGORIES[0] ?? "อื่น ๆ",
    description: "",
    recipient: "",
    amount: "",
    notes: "",
    nopChecked: false,
    nopAmount: "",
    besChecked: false,
    besAmount: "",
  };
}

function recordToForm(r: OERecord): FormState {
  const payers = parsePayers(r.payers);
  const nop = payers.find((p) => p.name === "นพ");
  const bes = payers.find((p) => p.name === "เบส");
  return {
    expenseDate: r.expenseDate,
    month: String(r.month),
    year: String(r.year),
    category: r.category,
    description: r.description,
    recipient: r.recipient,
    amount: String(r.amount),
    notes: r.notes ?? "",
    nopChecked: !!nop,
    nopAmount: nop ? String(nop.amount) : "",
    besChecked: !!bes,
    besAmount: bes ? String(bes.amount) : "",
  };
}

// ─── RecordFormDialog ──────────────────────────────────────────────────────────

function RecordFormDialog({
  building, mode, record, onClose, onSaved,
}: {
  building: "A" | "B";
  mode: "add" | "edit" | "copy";
  record: OERecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const qc = useQueryClient();
  const isEdit = mode === "edit";

  const [form, setForm] = useState<FormState>(() =>
    record && (isEdit || mode === "copy") ? recordToForm(record) : emptyForm()
  );
  const [err, setErr] = useState("");

  const set = (k: keyof FormState, v: string) => setForm(f => ({ ...f, [k]: v }));

  function handleDateChange(date: string) {
    const d = new Date(date + "T00:00:00");
    if (!isNaN(d.getTime())) {
      setForm(f => ({
        ...f,
        expenseDate: date,
        month: String(d.getMonth() + 1),
        year: String(d.getFullYear() + 543),
      }));
    } else {
      set("expenseDate", date);
    }
  }

  const mut = useMutation({
    mutationFn: () => {
      const payers: PayerEntry[] = [];
      if (form.nopChecked) payers.push({ name: "นพ", amount: parseFloat(form.nopAmount) || 0 });
      if (form.besChecked) payers.push({ name: "เบส", amount: parseFloat(form.besAmount) || 0 });
      const body = {
        building,
        expenseDate: form.expenseDate,
        month: parseInt(form.month) || currentMonth(),
        year: parseInt(form.year) || buddhistYear(),
        category: form.category,
        description: form.description.trim(),
        recipient: form.recipient.trim(),
        amount: parseFloat(form.amount) || 0,
        notes: form.notes.trim() || undefined,
        payers: payers.length > 0 ? payers : undefined,
      };
      if (isEdit && record)
        return apiFetch(`/api/admin/operating-expenses/${record.id}`, { method: "PUT", body: JSON.stringify(body) });
      return apiFetch("/api/admin/operating-expenses", { method: "POST", body: JSON.stringify(body) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["oe-records", building] });
      qc.invalidateQueries({ queryKey: ["oe-dashboard", building] });
      qc.invalidateQueries({ queryKey: ["oe-payer-summary"] });
      onSaved();
      onClose();
    },
    onError: (e: Error) => setErr(e.message),
  });

  function validate(): string {
    if (!form.expenseDate) return "กรุณาเลือกวันที่";
    if (!form.category) return "กรุณาเลือกประเภทค่าใช้จ่าย";
    if (!form.description.trim()) return "กรุณากรอกรายละเอียด";
    if (form.amount === "" || isNaN(parseFloat(form.amount))) return "กรุณากรอกจำนวนเงิน";
    if (parseFloat(form.amount) < 0) return "จำนวนเงินต้องไม่ติดลบ";
    return "";
  }

  function handleSubmit() {
    const e = validate();
    if (e) { setErr(e); return; }
    setErr("");
    mut.mutate();
  }

  const title = isEdit ? "แก้ไขรายการ" : mode === "copy" ? "คัดลอกรายการ" : "เพิ่มรายการใหม่";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title} — ตึก {building}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>วันที่ *</Label>
              <Input type="date" value={form.expenseDate} onChange={(e) => handleDateChange(e.target.value)} className="h-9" />
            </div>
            <div className="space-y-1">
              <Label>เดือน / ปี พ.ศ.</Label>
              <div className="flex gap-1">
                <div className="flex-1 h-9 px-3 text-xs border rounded-md flex items-center bg-muted text-muted-foreground overflow-hidden">
                  {THAI_MONTHS[(parseInt(form.month) || 1) - 1]}
                </div>
                <Input
                  value={form.year}
                  onChange={(e) => set("year", e.target.value)}
                  className="h-9 w-[72px] text-center text-xs"
                  placeholder="2568"
                />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <Label>ประเภทค่าใช้จ่าย *</Label>
            <Select value={form.category} onValueChange={(v) => set("category", v)}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>รายละเอียด *</Label>
            <Input
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="เช่น ค่าเช่าตึกเดือนกรกฎาคม 2568"
              className="h-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>ผู้รับเงิน</Label>
              <Input
                value={form.recipient}
                onChange={(e) => set("recipient", e.target.value)}
                placeholder="เช่น นายสมชาย ใจดี"
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label>จำนวนเงิน (บาท) *</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value)}
                placeholder="0.00"
                className="h-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>หมายเหตุ</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={2}
              placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)"
            />
          </div>

          {/* ─── ผู้ชำระเงิน ─── */}
          <div className="space-y-2 border rounded-md p-3 bg-muted/30">
            <Label className="text-sm font-semibold">ผู้ชำระเงิน</Label>
            <div className="space-y-2">
              {/* นพ */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer min-w-[56px]">
                  <input
                    type="checkbox"
                    checked={form.nopChecked}
                    onChange={(e) => setForm(f => ({
                      ...f,
                      nopChecked: e.target.checked,
                      nopAmount: e.target.checked ? f.nopAmount : "",
                    }))}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span className="text-sm font-medium">นพ</span>
                </label>
                <div className="flex items-center gap-1 flex-1">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.nopAmount}
                    onChange={(e) => set("nopAmount", e.target.value)}
                    disabled={!form.nopChecked}
                    placeholder="0.00"
                    className="h-8 text-sm"
                  />
                  <span className="text-xs text-muted-foreground shrink-0">บาท</span>
                </div>
              </div>
              {/* เบส */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer min-w-[56px]">
                  <input
                    type="checkbox"
                    checked={form.besChecked}
                    onChange={(e) => setForm(f => ({
                      ...f,
                      besChecked: e.target.checked,
                      besAmount: e.target.checked ? f.besAmount : "",
                    }))}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <span className="text-sm font-medium">เบส</span>
                </label>
                <div className="flex items-center gap-1 flex-1">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.besAmount}
                    onChange={(e) => set("besAmount", e.target.value)}
                    disabled={!form.besChecked}
                    placeholder="0.00"
                    className="h-8 text-sm"
                  />
                  <span className="text-xs text-muted-foreground shrink-0">บาท</span>
                </div>
              </div>
            </div>
          </div>

          {err && (
            <p className="text-destructive text-xs bg-destructive/10 px-3 py-2 rounded">{err}</p>
          )}
        </div>
        <DialogFooter className="gap-2 mt-2">
          <Button variant="ghost" size="sm" onClick={() => { setForm(emptyForm()); setErr(""); }}>
            รีเซ็ต
          </Button>
          <Button variant="outline" size="sm" onClick={onClose}>ยกเลิก</Button>
          <Button size="sm" onClick={handleSubmit} disabled={mut.isPending}>
            {mut.isPending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── ViewDialog ────────────────────────────────────────────────────────────────

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3 py-0.5">
      <span className="text-muted-foreground shrink-0 w-32">{label}</span>
      <span className="font-medium break-words">{value}</span>
    </div>
  );
}

function ViewDialog({ record, onClose }: { record: OERecord; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>รายละเอียดค่าใช้จ่าย</DialogTitle></DialogHeader>
        <div className="text-sm space-y-1 divide-y">
          <div className="space-y-1 pb-3">
            <Row label="ตึก" value={`ตึก ${record.building}`} />
            <Row label="วันที่" value={thaiDate(record.expenseDate)} />
            <Row label="เดือน/ปี" value={`${THAI_MONTHS[record.month - 1] ?? ""} ${record.year}`} />
          </div>
          <div className="space-y-1 pt-3 pb-3">
            <Row label="ประเภท" value={record.category} />
            <Row label="รายละเอียด" value={record.description} />
            <Row label="ผู้รับเงิน" value={record.recipient || "—"} />
          </div>
          <div className="space-y-1 pt-3 pb-3">
            <Row label="จำนวนเงิน" value={formatAmt(record.amount) + " บาท"} />
            <Row label="หมายเหตุ" value={record.notes || "—"} />
            {(() => {
              const payers = parsePayers(record.payers);
              if (payers.length === 0) return null;
              return (
                <div className="flex gap-3 py-0.5">
                  <span className="text-muted-foreground shrink-0 w-32">ผู้ชำระเงิน</span>
                  <span className="font-medium">
                    {payers.map((p) => `${p.name} ${formatAmt(p.amount)} บาท`).join(" · ")}
                  </span>
                </div>
              );
            })()}
          </div>
          <div className="space-y-1 pt-3 text-xs text-muted-foreground">
            <Row label="บันทึกโดย" value={record.recordedBy} />
            <Row label="วันที่บันทึก" value={thaiDateTime(record.createdAt)} />
            <Row label="แก้ไขล่าสุด" value={thaiDateTime(record.updatedAt)} />
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>ปิด</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── DeleteConfirmDialog ───────────────────────────────────────────────────────

function DeleteConfirmDialog({ record, onClose }: {
  record: OERecord;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: () => apiFetch(`/api/admin/operating-expenses/${record.id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["oe-records"] });
      qc.invalidateQueries({ queryKey: ["oe-dashboard"] });
      qc.invalidateQueries({ queryKey: ["oe-payer-summary"] });
      onClose();
    },
  });
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>ยืนยันการลบ</DialogTitle></DialogHeader>
        <div className="text-sm space-y-1">
          <p>ต้องการลบรายการนี้ใช่หรือไม่?</p>
          <p className="font-medium">{record.description}</p>
          <p className="text-muted-foreground">จำนวน {formatAmt(record.amount)} บาท</p>
          <p className="text-destructive text-xs">การลบนี้ไม่สามารถกู้คืนได้</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={() => mut.mutate()} disabled={mut.isPending}>
            {mut.isPending ? "กำลังลบ..." : "ลบ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── AuditLogsDialog ───────────────────────────────────────────────────────────

const ACTION_LABELS: Record<string, string> = {
  create: "เพิ่มรายการ",
  update: "แก้ไขรายการ",
  delete: "ลบรายการ",
};

function AuditLogsDialog({ onClose }: { onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["oe-logs"],
    queryFn: () => apiFetch<{ logs: OELog[] }>("/api/admin/operating-expenses/logs?limit=200"),
  });
  const logs = data?.logs ?? [];

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader><DialogTitle>ประวัติการเปลี่ยนแปลง ({logs.length} รายการ)</DialogTitle></DialogHeader>
        {isLoading && <p className="text-sm text-muted-foreground py-6 text-center">กำลังโหลด...</p>}
        {!isLoading && logs.length === 0 && (
          <p className="text-sm text-muted-foreground py-6 text-center">ยังไม่มีประวัติ</p>
        )}
        {logs.length > 0 && (
          <div className="space-y-0 text-xs divide-y">
            {logs.map((l) => {
              let summary = "";
              const data = l.action === "delete" ? l.oldData : l.newData;
              if (data) {
                try {
                  const o = JSON.parse(data) as { description?: string; amount?: number };
                  summary = `${o.description ?? ""} — ${formatAmt(o.amount)} บาท`;
                } catch { /* ignore */ }
              }
              return (
                <div key={l.id} className="flex gap-2 py-2 items-start">
                  <span className={`shrink-0 font-medium ${
                    l.action === "delete" ? "text-destructive"
                    : l.action === "create" ? "text-green-600"
                    : "text-blue-600"
                  }`}>
                    {ACTION_LABELS[l.action] ?? l.action}
                  </span>
                  <span className="text-muted-foreground shrink-0">{l.actor}</span>
                  <span className="flex-1 min-w-0 text-muted-foreground truncate">{summary}</span>
                  <span className="text-muted-foreground shrink-0 ml-auto">{thaiDateTime(l.createdAt)}</span>
                </div>
              );
            })}
          </div>
        )}
        <DialogFooter><Button variant="outline" onClick={onClose}>ปิด</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── DashboardCards ────────────────────────────────────────────────────────────

function DashboardCards({ building }: { building: "A" | "B" }) {
  const { data, isLoading } = useQuery({
    queryKey: ["oe-dashboard", building],
    queryFn: () => apiFetch<OEDashboard>(`/api/admin/operating-expenses/dashboard?building=${building}`),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="border rounded-lg p-4 bg-muted/30 h-20 animate-pulse" />
        ))}
      </div>
    );
  }
  if (!data) return null;

  const cards = [
    { label: "ค่าใช้จ่ายเดือนนี้", value: formatAmt(data.thisMonthTotal) + " บาท", color: "border-blue-200 bg-blue-50 text-blue-700" },
    { label: "ค่าใช้จ่ายปีนี้", value: formatAmt(data.thisYearTotal) + " บาท", color: "border-orange-200 bg-orange-50 text-orange-700" },
    { label: "รวมทั้งหมด", value: formatAmt(data.allTimeTotal) + " บาท", color: "border-red-200 bg-red-50 text-red-700" },
    { label: "จำนวนรายการ", value: data.count.toLocaleString("th-TH") + " รายการ", color: "border-purple-200 bg-purple-50 text-purple-700" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-lg border p-3 ${c.color}`}>
            <p className="text-[11px] font-medium opacity-80">{c.label}</p>
            <p className="text-sm font-bold mt-1 break-words leading-snug">{c.value}</p>
          </div>
        ))}
      </div>
      {data.byCategory.length > 0 && (
        <div className="border rounded-lg p-3">
          <p className="text-xs font-medium text-muted-foreground mb-2">ค่าใช้จ่ายแยกตามประเภท (ทั้งหมด)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {data.byCategory.slice(0, 8).map((c) => (
              <div key={c.category} className="flex justify-between text-xs gap-2">
                <span className="text-muted-foreground truncate">{c.category}</span>
                <span className="font-medium shrink-0 tabular-nums">{formatAmt(c.total)} บาท</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── BuildingSection ───────────────────────────────────────────────────────────

function BuildingSection({ building }: { building: "A" | "B" }) {
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<OERecord | null>(null);
  const [copyRecord, setCopyRecord] = useState<OERecord | null>(null);
  const [viewRecord, setViewRecord] = useState<OERecord | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<OERecord | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [showDash, setShowDash] = useState(true);

  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [sortBy, setSortBy] = useState("date");

  const qParams = new URLSearchParams({ building });
  if (filterMonth) qParams.set("month", filterMonth);
  if (filterYear) qParams.set("year", filterYear);
  if (filterCategory) qParams.set("category", filterCategory);
  if (filterDateFrom) qParams.set("dateFrom", filterDateFrom);
  if (filterDateTo) qParams.set("dateTo", filterDateTo);
  if (search) qParams.set("search", search);
  if (sortBy !== "date") qParams.set("sortBy", sortBy);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["oe-records", building, filterMonth, filterYear, filterCategory, filterDateFrom, filterDateTo, search, sortBy],
    queryFn: () => apiFetch<{ records: OERecord[] }>(`/api/admin/operating-expenses?${qParams}`),
  });
  const records = data?.records ?? [];
  const totalShown = records.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  function exportCSV() {
    const header = ["ลำดับ","ตึก","วันที่","เดือน","ปี พ.ศ.","ประเภท","รายละเอียด","ผู้รับเงิน","จำนวนเงิน","หมายเหตุ","บันทึกโดย"];
    const rows = [
      header.join(","),
      ...records.map((r, i) => [
        i + 1,
        r.building,
        r.expenseDate,
        r.month,
        r.year,
        `"${r.category.replace(/"/g, '""')}"`,
        `"${r.description.replace(/"/g, '""')}"`,
        `"${r.recipient.replace(/"/g, '""')}"`,
        r.amount,
        `"${(r.notes ?? "").replace(/"/g, '""')}"`,
        r.recordedBy,
      ].join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + rows], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ค่าใช้จ่ายกิจการ-ตึก${building}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  function clearFilters() {
    setSearch(""); setFilterMonth(""); setFilterYear("");
    setFilterCategory(""); setFilterDateFrom(""); setFilterDateTo(""); setSortBy("date");
  }

  return (
    <div className="space-y-4">
      {/* Top actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          onClick={() => setShowDash(d => !d)}
          className="text-sm font-medium text-primary hover:underline"
        >
          {showDash ? "ซ่อนสรุป ▲" : "แสดงสรุป ▼"}
        </button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowLogs(true)} className="gap-1.5 text-xs">
            <ClipboardList className="w-3.5 h-3.5" /> ประวัติ
          </Button>
          <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1.5 text-xs">
            <Download className="w-3.5 h-3.5" /> Excel/CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5 text-xs">
            <Printer className="w-3.5 h-3.5" /> พิมพ์
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)} className="gap-1.5 text-xs">
            <Plus className="w-3.5 h-3.5" /> เพิ่มรายการ
          </Button>
        </div>
      </div>

      {/* Dashboard */}
      {showDash && <DashboardCards building={building} />}

      {/* Filters */}
      <div className="border rounded-lg p-3 space-y-2 bg-muted/20">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="ค้นหา รายละเอียด / ประเภท / ผู้รับเงิน..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 text-xs flex-1 min-w-36"
          />
          <Select value={filterMonth || "_all"} onValueChange={(v) => setFilterMonth(v === "_all" ? "" : v)}>
            <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">ทุกเดือน</SelectItem>
              {THAI_MONTHS.map((m, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterYear || "_all"} onValueChange={(v) => setFilterYear(v === "_all" ? "" : v)}>
            <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">ทุกปี</SelectItem>
              {yearOptions().map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterCategory || "_all"} onValueChange={(v) => setFilterCategory(v === "_all" ? "" : v)}>
            <SelectTrigger className="h-8 text-xs w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">ทุกประเภท</SelectItem>
              {EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-muted-foreground shrink-0">วันที่:</span>
          <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="h-8 text-xs w-36" />
          <span className="text-xs text-muted-foreground">–</span>
          <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="h-8 text-xs w-36" />
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">เรียงวันที่</SelectItem>
              <SelectItem value="amount">เรียงยอดเงิน</SelectItem>
              <SelectItem value="category">เรียงประเภท</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">ล้างตัวกรอง</Button>
          <Button variant="ghost" size="sm" onClick={() => void refetch()} className="h-8 px-2">
            <RefreshCw className="w-3 h-3" />
          </Button>
        </div>
      </div>

      {/* Summary row */}
      <p className="text-xs text-muted-foreground">
        แสดง {records.length} รายการ | รวม{" "}
        <span className="font-semibold text-foreground">{formatAmt(totalShown)}</span> บาท
      </p>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-muted-foreground">กำลังโหลด...</div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">ไม่พบรายการ</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">วันที่</th>
                <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground hidden sm:table-cell">ประเภท</th>
                <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">รายละเอียด</th>
                <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground hidden md:table-cell">ผู้รับเงิน</th>
                <th className="text-right px-3 py-2 text-xs font-medium text-muted-foreground">จำนวนเงิน</th>
                <th className="text-center px-3 py-2 text-xs font-medium text-muted-foreground">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{thaiDate(r.expenseDate)}</td>
                  <td className="px-3 py-2 hidden sm:table-cell">
                    <span className="bg-muted px-1.5 py-0.5 rounded text-[11px]">{r.category}</span>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium text-xs leading-snug">{r.description}</p>
                    {r.notes && (
                      <p className="text-muted-foreground text-[11px] truncate max-w-xs">{r.notes}</p>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground hidden md:table-cell">
                    {r.recipient || "—"}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {formatAmt(r.amount)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-0.5">
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setViewRecord(r)} title="ดูรายละเอียด">
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setEditRecord(r)} title="แก้ไข">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => setCopyRecord(r)} title="คัดลอก">
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        className="w-7 h-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteRecord(r)} title="ลบ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t bg-muted/30">
              <tr>
                <td colSpan={5} className="px-3 py-2 text-xs font-medium text-right text-muted-foreground">
                  รวม {records.length} รายการ
                </td>
                <td className="px-3 py-2 text-right font-bold tabular-nums">
                  {formatAmt(totalShown)} บาท
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* Dialogs */}
      {addOpen && (
        <RecordFormDialog building={building} mode="add" record={null}
          onClose={() => setAddOpen(false)} onSaved={() => {}} />
      )}
      {editRecord && (
        <RecordFormDialog building={building} mode="edit" record={editRecord}
          onClose={() => setEditRecord(null)} onSaved={() => {}} />
      )}
      {copyRecord && (
        <RecordFormDialog building={building} mode="copy" record={copyRecord}
          onClose={() => setCopyRecord(null)} onSaved={() => {}} />
      )}
      {viewRecord && (
        <ViewDialog record={viewRecord} onClose={() => setViewRecord(null)} />
      )}
      {deleteRecord && (
        <DeleteConfirmDialog record={deleteRecord} onClose={() => setDeleteRecord(null)} />
      )}
      {showLogs && <AuditLogsDialog onClose={() => setShowLogs(false)} />}
    </div>
  );
}

// ─── PayerSummaryCard ──────────────────────────────────────────────────────────

type PayerStat = { name: string; count: number; total: number };

function computePayerStats(records: OERecord[]): PayerStat[] {
  const map = new Map<string, PayerStat>();
  for (const r of records) {
    const payers = parsePayers(r.payers);
    for (const p of payers) {
      const prev = map.get(p.name) ?? { name: p.name, count: 0, total: 0 };
      prev.count += 1;
      prev.total += typeof p.amount === "number" ? p.amount : Number(p.amount) || 0;
      map.set(p.name, prev);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

function PayerSummaryCard() {
  const [open, setOpen] = useState(false);
  const [filterBuilding, setFilterBuilding] = useState<"A" | "B" | "all">("all");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState(String(buddhistYear()));

  const qParams = new URLSearchParams();
  if (filterBuilding !== "all") qParams.set("building", filterBuilding);
  if (filterMonth) qParams.set("month", filterMonth);
  if (filterYear) qParams.set("year", filterYear);

  const { data, isLoading } = useQuery({
    queryKey: ["oe-payer-summary", filterBuilding, filterMonth, filterYear],
    queryFn: () => apiFetch<{ records: OERecord[] }>(`/api/admin/operating-expenses?${qParams}`),
    enabled: open,
  });

  const records = data?.records ?? [];
  const stats = computePayerStats(records);
  const grandTotal = stats.reduce((s, p) => s + p.total, 0);

  // Settlement (2 payers only)
  let settlement: { debtor: string; creditor: string; amount: number } | null = null;
  let fairShare: number | null = null;
  if (stats.length >= 2) {
    fairShare = grandTotal / stats.length;
    if (stats.length === 2) {
      const [a, b] = stats as [PayerStat, PayerStat];
      const diff = (a.total - b.total) / 2;
      if (Math.abs(diff) > 0.005) {
        settlement = {
          creditor: diff > 0 ? a.name : b.name,
          debtor: diff > 0 ? b.name : a.name,
          amount: Math.abs(diff),
        };
      }
    }
  }

  const buildingLabel = filterBuilding === "all" ? "รวมทุกตึก"
    : filterBuilding === "A" ? "ตึก A" : "ตึก B";
  const monthLabel = filterMonth ? (THAI_MONTHS[parseInt(filterMonth) - 1] ?? "") : "ทุกเดือน";
  const yearLabel = filterYear || "ทุกปี";

  return (
    <div className="border rounded-lg overflow-hidden">
      {/* Header / toggle */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-indigo-50 hover:bg-indigo-100 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-indigo-800">💳 สรุปยอดผู้ชำระ</span>
          {!open && stats.length > 0 && (
            <span className="text-xs text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded-full">
              {stats.map((s) => `${s.name} ${formatAmt(s.total)} บาท`).join(" · ")}
            </span>
          )}
        </div>
        <span className="text-xs text-indigo-600">{open ? "▲ ซ่อน" : "▼ แสดง"}</span>
      </button>

      {open && (
        <div className="p-4 space-y-4 bg-white">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            {/* Building */}
            <Select value={filterBuilding} onValueChange={(v) => setFilterBuilding(v as "A" | "B" | "all")}>
              <SelectTrigger className="h-8 text-xs w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">รวมทุกตึก</SelectItem>
                <SelectItem value="A">ตึก A</SelectItem>
                <SelectItem value="B">ตึก B</SelectItem>
              </SelectContent>
            </Select>
            {/* Month */}
            <Select value={filterMonth || "_all"} onValueChange={(v) => setFilterMonth(v === "_all" ? "" : v)}>
              <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">ทุกเดือน</SelectItem>
                {THAI_MONTHS.map((m, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Year */}
            <Select value={filterYear || "_all"} onValueChange={(v) => setFilterYear(v === "_all" ? "" : v)}>
              <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_all">ทุกปี</SelectItem>
                {yearOptions().map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="py-6 text-center text-sm text-muted-foreground">กำลังคำนวณ...</div>
          )}

          {/* No payer data */}
          {!isLoading && stats.length === 0 && (
            <div className="py-6 text-center text-sm text-muted-foreground">
              ยังไม่มีข้อมูลผู้ชำระในช่วงที่เลือก
            </div>
          )}

          {!isLoading && stats.length > 0 && (
            <>
              {/* Title */}
              <div className="border-b pb-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">สรุปผู้ชำระ</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {filterMonth ? `เดือน ${monthLabel} ${yearLabel}` : yearLabel !== "ทุกปี" ? `ปี ${yearLabel}` : "ทั้งหมด"} · {buildingLabel}
                </p>
              </div>

              {/* Per-payer stats */}
              <div className="space-y-3">
                {stats.map((s) => {
                  const diff = fairShare != null ? s.total - fairShare : null;
                  const isExcess = diff != null && diff > 0.005;
                  const isShort = diff != null && diff < -0.005;
                  return (
                    <div key={s.name} className="rounded-lg border p-3 bg-muted/20 space-y-1">
                      <p className="text-sm font-bold text-foreground">{s.name}</p>
                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <span className="text-muted-foreground">จำนวนรายการที่ชำระ</span>
                        <span className="font-medium text-right">{s.count.toLocaleString("th-TH")} รายการ</span>
                        <span className="text-muted-foreground">ยอดที่ชำระ</span>
                        <span className="font-semibold text-right tabular-nums">{formatAmt(s.total)} บาท</span>
                      </div>
                      {diff != null && (
                        <p className={`text-xs font-medium mt-1 ${isExcess ? "text-green-600" : isShort ? "text-red-500" : "text-muted-foreground"}`}>
                          {isExcess ? `จ่ายเกิน ${formatAmt(diff)} บาท`
                            : isShort ? `จ่ายขาด ${formatAmt(Math.abs(diff))} บาท`
                            : "ยอดสมดุล"}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Grand total + fair share */}
              <div className="border rounded-lg p-3 bg-slate-50 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">ค่าใช้จ่ายรวมทั้งหมด</span>
                  <span className="font-bold tabular-nums">{formatAmt(grandTotal)} บาท</span>
                </div>
                {fairShare != null && (
                  <div className="flex justify-between border-t pt-1.5">
                    <span className="text-muted-foreground text-xs">ควรรับผิดชอบคนละ ({stats.length} คน)</span>
                    <span className="font-semibold tabular-nums text-blue-700">{formatAmt(fairShare)} บาท</span>
                  </div>
                )}
              </div>

              {/* Settlement */}
              {stats.length === 2 && (
                <div className={`rounded-lg border p-3 text-sm ${settlement ? "bg-amber-50 border-amber-200" : "bg-green-50 border-green-200"}`}>
                  <p className="text-xs font-semibold mb-1 text-muted-foreground uppercase tracking-wide">สรุป</p>
                  {settlement ? (
                    <p className="font-semibold text-amber-800">
                      {settlement.debtor} ควรโอนให้ {settlement.creditor}{" "}
                      <span className="tabular-nums">{formatAmt(settlement.amount)} บาท</span>
                    </p>
                  ) : (
                    <p className="font-semibold text-green-700">ยอดค่าใช้จ่ายของทั้งสองฝ่ายสมดุลแล้ว</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── export ────────────────────────────────────────────────────────────────────

export function AdminOperatingExpensesSection() {
  const [building, setBuilding] = useState<"A" | "B">("A");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold">ค่าใช้จ่ายกิจการ</h2>
          <p className="text-xs text-muted-foreground">บันทึกและติดตามค่าใช้จ่ายในการดำเนินกิจการ</p>
        </div>
        <div className="flex gap-2">
          {(["A", "B"] as const).map((b) => (
            <Button
              key={b}
              variant={building === b ? "default" : "outline"}
              size="sm"
              onClick={() => setBuilding(b)}
            >
              ตึก {b}
            </Button>
          ))}
        </div>
      </div>
      <BuildingSection key={building} building={building} />
      <PayerSummaryCard />
    </div>
  );
}
