import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getStoredToken } from "@/hooks/use-admin-auth";
import { Loader2, Plus, Eye, Pencil, Trash2, History, Search, X } from "lucide-react";

// ─── types ───────────────────────────────────────────────────────────────────

type DepositStatus = "residing" | "contract_ended" | "moved_out" | "returned" | "forfeited";

interface SecurityDeposit {
  id: number;
  building: string;
  roomNumber: string;
  tenantName: string;
  depositAmount: number;
  depositDate: string;
  contractStartDate: string;
  contractEndDate: string;
  status: DepositStatus;
  returnAmount?: number | null;
  returnDate?: string | null;
  returnRecipient?: string | null;
  forfeitAmount?: number | null;
  forfeitReason?: string | null;
  forfeitDate?: string | null;
  deductionAmount?: number | null;
  notes?: string | null;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface Dashboard {
  totalDeposit: number;
  totalRooms: number;
  returnedRooms: number;
  forfeitedRooms: number;
  pendingRooms: number;
  totalReturnedAmount: number;
  totalForfeitedAmount: number;
  remainingAmount: number;
}

interface DepositLog {
  id: number;
  depositId: number | null;
  action: string;
  actor: string;
  ip: string | null;
  oldData: string | null;
  newData: string | null;
  createdAt: string;
}

// ─── helpers ─────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<DepositStatus, string> = {
  residing: "พักอาศัยอยู่",
  contract_ended: "ครบสัญญา",
  moved_out: "ย้ายออก",
  returned: "คืนเงินประกันแล้ว",
  forfeited: "ริบเงินประกัน",
};

const STATUS_COLORS: Record<DepositStatus, string> = {
  residing: "bg-blue-100 text-blue-700 border-blue-200",
  contract_ended: "bg-yellow-100 text-yellow-700 border-yellow-200",
  moved_out: "bg-orange-100 text-orange-700 border-orange-200",
  returned: "bg-green-100 text-green-700 border-green-200",
  forfeited: "bg-red-100 text-red-700 border-red-200",
};

const ACTION_LABELS: Record<string, string> = {
  create: "เพิ่มรายการ",
  update: "แก้ไขรายการ",
  delete: "ลบรายการ",
};

function fmt(n: number | null | undefined): string {
  if (n == null) return "–";
  return n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function thDate(s: string | null | undefined): string {
  if (!s) return "–";
  const parts = s.split("-");
  if (parts.length !== 3) return s;
  const [y, m, d] = parts;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const mi = parseInt(m ?? "1") - 1;
  const buddhist = parseInt(y ?? "0") + 543;
  return `${parseInt(d ?? "0")} ${months[mi] ?? ""} ${buddhist}`;
}

function toISO(s: string): string {
  if (!s) return "";
  return s;
}

function authHeader(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...authHeader(), ...(opts?.headers ?? {}) },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
  return json as T;
}

// ─── empty form ───────────────────────────────────────────────────────────────

function emptyForm(building: string) {
  const today = new Date().toISOString().split("T")[0] ?? "";
  return {
    building,
    roomNumber: "",
    tenantName: "",
    depositAmount: "",
    depositDate: today,
    contractStartDate: today,
    contractEndDate: "",
    status: "residing" as DepositStatus,
    returnAmount: "",
    returnDate: "",
    returnRecipient: "",
    forfeitAmount: "",
    forfeitReason: "",
    forfeitDate: "",
    deductionAmount: "",
    notes: "",
  };
}

// ─── form dialog ─────────────────────────────────────────────────────────────

function DepositFormDialog({
  open,
  onClose,
  initial,
  building,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: SecurityDeposit | null;
  building: string;
  onSaved: () => void;
}) {
  const [form, setForm] = useState(emptyForm(building));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initial) {
        setForm({
          building: initial.building,
          roomNumber: initial.roomNumber,
          tenantName: initial.tenantName,
          depositAmount: String(initial.depositAmount ?? ""),
          depositDate: initial.depositDate ?? "",
          contractStartDate: initial.contractStartDate ?? "",
          contractEndDate: initial.contractEndDate ?? "",
          status: initial.status,
          returnAmount: initial.returnAmount != null ? String(initial.returnAmount) : "",
          returnDate: initial.returnDate ?? "",
          returnRecipient: initial.returnRecipient ?? "",
          forfeitAmount: initial.forfeitAmount != null ? String(initial.forfeitAmount) : "",
          forfeitReason: initial.forfeitReason ?? "",
          forfeitDate: initial.forfeitDate ?? "",
          deductionAmount: initial.deductionAmount != null ? String(initial.deductionAmount) : "",
          notes: initial.notes ?? "",
        });
      } else {
        setForm(emptyForm(building));
      }
      setError(null);
    }
  }, [open, initial, building]);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const depositAmt = parseFloat(form.depositAmount) || 0;
  const deductAmt = parseFloat(form.deductionAmount) || 0;
  const netReturn = depositAmt - deductAmt;

  const handleSave = async () => {
    setError(null);
    const missing: string[] = [];
    if (!form.roomNumber.trim()) missing.push("เลขห้อง");
    if (!form.tenantName.trim()) missing.push("ชื่อผู้เช่า");
    if (!form.depositDate) missing.push("วันที่รับเงินประกัน");
    if (!form.contractStartDate) missing.push("วันที่เริ่มสัญญา");
    if (!form.contractEndDate) missing.push("วันที่ครบกำหนดสัญญา");
    if (missing.length > 0) { setError(`กรุณากรอก: ${missing.join(", ")}`); return; }

    const body: Record<string, unknown> = {
      building: form.building || building,
      roomNumber: form.roomNumber.trim(),
      tenantName: form.tenantName.trim(),
      depositAmount: parseFloat(form.depositAmount) || 0,
      depositDate: form.depositDate,
      contractStartDate: form.contractStartDate,
      contractEndDate: form.contractEndDate,
      status: form.status,
      notes: form.notes.trim() || undefined,
    };
    if (form.status === "returned") {
      body.returnAmount = parseFloat(form.returnAmount) || 0;
      body.returnDate = form.returnDate || undefined;
      body.returnRecipient = form.returnRecipient.trim() || undefined;
      if (form.deductionAmount) body.deductionAmount = parseFloat(form.deductionAmount) || 0;
    }
    if (form.status === "forfeited") {
      body.forfeitAmount = parseFloat(form.forfeitAmount) || 0;
      body.forfeitReason = form.forfeitReason.trim() || undefined;
      body.forfeitDate = form.forfeitDate || undefined;
      if (form.deductionAmount) body.deductionAmount = parseFloat(form.deductionAmount) || 0;
    }

    try {
      setSaving(true);
      if (initial) {
        await apiFetch(`/admin/security-deposits/${initial.id}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/admin/security-deposits", {
          method: "POST",
          body: JSON.stringify(body),
        });
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "แก้ไขข้อมูลเงินประกัน" : "เพิ่มข้อมูลเงินประกัน"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Basic info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>ตึก</Label>
              <Select value={form.building || building} onValueChange={(v) => set("building", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="A">ตึก A</SelectItem>
                  <SelectItem value="B">ตึก B</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>เลขห้อง <span className="text-destructive">*</span></Label>
              <Input placeholder="เช่น 101" value={form.roomNumber} onChange={(e) => set("roomNumber", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1">
            <Label>ชื่อผู้เช่า <span className="text-destructive">*</span></Label>
            <Input placeholder="ชื่อ-นามสกุล" value={form.tenantName} onChange={(e) => set("tenantName", e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>จำนวนเงินประกัน (บาท)</Label>
              <Input type="number" min="0" step="0.01" placeholder="0.00" value={form.depositAmount} onChange={(e) => set("depositAmount", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>วันที่รับเงินประกัน <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.depositDate} onChange={(e) => set("depositDate", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>วันที่เริ่มสัญญา <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.contractStartDate} onChange={(e) => set("contractStartDate", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>วันที่ครบกำหนดสัญญา <span className="text-destructive">*</span></Label>
              <Input type="date" value={form.contractEndDate} onChange={(e) => set("contractEndDate", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1">
            <Label>สถานะ</Label>
            <Select value={form.status} onValueChange={(v) => set("status", v as DepositStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.entries(STATUS_LABELS) as [DepositStatus, string][]).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Return fields */}
          {form.status === "returned" && (
            <div className="border border-green-200 rounded-lg p-3 space-y-3 bg-green-50">
              <p className="text-sm font-medium text-green-700">ข้อมูลการคืนเงินประกัน</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>จำนวนเงินที่หัก (บาท)</Label>
                  <Input type="number" min="0" step="0.01" placeholder="0.00" value={form.deductionAmount} onChange={(e) => set("deductionAmount", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>เงินที่ต้องคืน (คำนวณอัตโนมัติ)</Label>
                  <div className="flex h-9 items-center px-3 rounded-md border bg-muted text-sm font-medium">
                    {netReturn.toLocaleString("th-TH")} บาท
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>จำนวนเงินที่คืน (บาท)</Label>
                  <Input type="number" min="0" step="0.01" placeholder="0.00" value={form.returnAmount} onChange={(e) => set("returnAmount", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>วันที่คืนเงิน</Label>
                  <Input type="date" value={form.returnDate} onChange={(e) => set("returnDate", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>ผู้รับเงิน</Label>
                <Input placeholder="ชื่อผู้รับเงินประกัน" value={form.returnRecipient} onChange={(e) => set("returnRecipient", e.target.value)} />
              </div>
            </div>
          )}

          {/* Forfeit fields */}
          {form.status === "forfeited" && (
            <div className="border border-red-200 rounded-lg p-3 space-y-3 bg-red-50">
              <p className="text-sm font-medium text-red-700">ข้อมูลการริบเงินประกัน</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>จำนวนเงินที่ริบ (บาท)</Label>
                  <Input type="number" min="0" step="0.01" placeholder="0.00" value={form.forfeitAmount} onChange={(e) => set("forfeitAmount", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>วันที่ริบ</Label>
                  <Input type="date" value={form.forfeitDate} onChange={(e) => set("forfeitDate", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>เหตุผล</Label>
                <Textarea placeholder="ระบุเหตุผลในการริบเงินประกัน" rows={2} value={form.forfeitReason} onChange={(e) => set("forfeitReason", e.target.value)} />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <Label>หมายเหตุ</Label>
            <Textarea placeholder="รายละเอียดเพิ่มเติม..." rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-md px-3 py-2">{error}</div>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => setForm(emptyForm(building))}>รีเซ็ต</Button>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              บันทึก
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── view dialog ─────────────────────────────────────────────────────────────

function ViewDialog({ record, onClose }: { record: SecurityDeposit | null; onClose: () => void }) {
  if (!record) return null;
  const rows: [string, string][] = [
    ["ตึก", `ตึก ${record.building}`],
    ["เลขห้อง", record.roomNumber],
    ["ชื่อผู้เช่า", record.tenantName],
    ["จำนวนเงินประกัน", `${fmt(record.depositAmount)} บาท`],
    ["วันที่รับเงินประกัน", thDate(record.depositDate)],
    ["วันที่เริ่มสัญญา", thDate(record.contractStartDate)],
    ["วันที่ครบกำหนดสัญญา", thDate(record.contractEndDate)],
    ["สถานะ", STATUS_LABELS[record.status] ?? record.status],
  ];
  if (record.deductionAmount != null) rows.push(["จำนวนเงินที่หัก", `${fmt(record.deductionAmount)} บาท`]);
  if (record.returnAmount != null) rows.push(["จำนวนเงินที่คืน", `${fmt(record.returnAmount)} บาท`]);
  if (record.returnDate) rows.push(["วันที่คืนเงิน", thDate(record.returnDate)]);
  if (record.returnRecipient) rows.push(["ผู้รับเงิน", record.returnRecipient]);
  if (record.forfeitAmount != null) rows.push(["จำนวนเงินที่ริบ", `${fmt(record.forfeitAmount)} บาท`]);
  if (record.forfeitDate) rows.push(["วันที่ริบ", thDate(record.forfeitDate)]);
  if (record.forfeitReason) rows.push(["เหตุผลการริบ", record.forfeitReason]);
  if (record.notes) rows.push(["หมายเหตุ", record.notes]);
  rows.push(["บันทึกโดย", record.recordedBy]);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>รายละเอียดเงินประกัน — ห้อง {record.roomNumber}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-2">
              <span className="text-sm text-muted-foreground w-36 shrink-0">{label}</span>
              <span className="text-sm font-medium break-words">{value}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── delete confirm ───────────────────────────────────────────────────────────

function DeleteConfirm({
  record,
  onClose,
  onDeleted,
}: {
  record: SecurityDeposit | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!record) return null;

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await apiFetch(`/admin/security-deposits/${record.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ยืนยันลบรายการ</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground py-2">
          ต้องการลบข้อมูลเงินประกันห้อง <strong>{record.roomNumber}</strong> ({record.tenantName}) ใช่หรือไม่?
          การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}ยืนยันลบ
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── logs dialog ──────────────────────────────────────────────────────────────

function LogsDialog({ onClose }: { onClose: () => void }) {
  const [logs, setLogs] = useState<DepositLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ data: DepositLog[] }>("/admin/security-deposits/logs/all")
      .then((r) => setLogs(r.data))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ประวัติการเปลี่ยนแปลง</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">ยังไม่มีประวัติ</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="border rounded-md p-3 text-xs space-y-1 bg-muted/30">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="font-mono">{ACTION_LABELS[log.action] ?? log.action}</Badge>
                  <span className="text-muted-foreground">{log.actor}</span>
                  {log.depositId && <span className="text-muted-foreground">รายการ #{log.depositId}</span>}
                  <span className="text-muted-foreground ml-auto">{new Date(log.createdAt).toLocaleString("th-TH")}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── main component ───────────────────────────────────────────────────────────

export function AdminSecurityDepositSection() {
  const [building, setBuilding] = useState<"A" | "B">("A");
  const [records, setRecords] = useState<SecurityDeposit[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [dashLoading, setDashLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("_all");
  const [monthFilter, setMonthFilter] = useState("_all");
  const [yearFilter, setYearFilter] = useState("_all");

  const [showForm, setShowForm] = useState(false);
  const [editRecord, setEditRecord] = useState<SecurityDeposit | null>(null);
  const [viewRecord, setViewRecord] = useState<SecurityDeposit | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<SecurityDeposit | null>(null);
  const [showLogs, setShowLogs] = useState(false);

  const currentBuddhistYear = new Date().getFullYear() + 543;
  const YEARS = Array.from({ length: 5 }, (_, i) => String(currentBuddhistYear - i));
  const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `เดือน ${i + 1}` }));

  const fetchDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const d = await apiFetch<Dashboard>(`/admin/security-deposits/dashboard?building=${building}`);
      setDashboard(d);
    } catch { setDashboard(null); }
    finally { setDashLoading(false); }
  }, [building]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ building });
      if (search) params.set("search", search);
      if (statusFilter !== "_all") params.set("status", statusFilter);
      if (monthFilter !== "_all") params.set("month", monthFilter);
      if (yearFilter !== "_all") params.set("year", yearFilter);
      const data = await apiFetch<{ data: SecurityDeposit[]; total: number }>(`/admin/security-deposits?${params}`);
      setRecords(data.data);
    } catch { setRecords([]); }
    finally { setLoading(false); }
  }, [building, search, statusFilter, monthFilter, yearFilter]);

  useEffect(() => {
    void fetchDashboard();
    void fetchRecords();
  }, [fetchDashboard, fetchRecords]);

  const handleSaved = () => {
    void fetchRecords();
    void fetchDashboard();
  };

  const handleDeleted = () => {
    setDeleteRecord(null);
    void fetchRecords();
    void fetchDashboard();
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("_all");
    setMonthFilter("_all");
    setYearFilter("_all");
  };

  const hasFilters = search || statusFilter !== "_all" || monthFilter !== "_all" || yearFilter !== "_all";

  return (
    <div className="space-y-5">
      {/* Building selector */}
      <div className="flex gap-2">
        {(["A", "B"] as const).map((b) => (
          <Button
            key={b}
            variant={building === b ? "default" : "outline"}
            onClick={() => setBuilding(b)}
            className="min-w-[90px]"
          >
            ตึก {b}
          </Button>
        ))}
      </div>

      {/* Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {dashLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
          ))
        ) : (
          <>
            <div className="rounded-lg border p-4 bg-blue-50 border-blue-200 text-blue-700">
              <p className="text-xl font-bold">{fmt(dashboard?.totalDeposit)}</p>
              <p className="text-xs font-medium mt-0.5">เงินประกันทั้งหมด (บาท)</p>
            </div>
            <div className="rounded-lg border p-4 bg-slate-50 border-slate-200 text-slate-700">
              <p className="text-2xl font-bold">{dashboard?.totalRooms ?? 0}</p>
              <p className="text-xs font-medium mt-0.5">ห้องที่บันทึก</p>
            </div>
            <div className="rounded-lg border p-4 bg-yellow-50 border-yellow-200 text-yellow-700">
              <p className="text-2xl font-bold">{dashboard?.pendingRooms ?? 0}</p>
              <p className="text-xs font-medium mt-0.5">ยังไม่ได้คืน</p>
            </div>
            <div className="rounded-lg border p-4 bg-green-50 border-green-200 text-green-700">
              <p className="text-2xl font-bold">{dashboard?.returnedRooms ?? 0}</p>
              <p className="text-xs font-medium mt-0.5">คืนเงินแล้ว</p>
            </div>
            <div className="rounded-lg border p-4 bg-red-50 border-red-200 text-red-700">
              <p className="text-2xl font-bold">{dashboard?.forfeitedRooms ?? 0}</p>
              <p className="text-xs font-medium mt-0.5">ริบเงินประกัน</p>
            </div>
          </>
        )}
      </div>

      {/* Summary amounts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border p-3 bg-card">
          <p className="text-xs text-muted-foreground">เงินประกันทั้งหมด</p>
          <p className="text-base font-bold text-blue-700">{fmt(dashboard?.totalDeposit)} บาท</p>
        </div>
        <div className="rounded-lg border p-3 bg-card">
          <p className="text-xs text-muted-foreground">คืนแล้ว</p>
          <p className="text-base font-bold text-green-700">{fmt(dashboard?.totalReturnedAmount)} บาท</p>
        </div>
        <div className="rounded-lg border p-3 bg-card">
          <p className="text-xs text-muted-foreground">ริบแล้ว</p>
          <p className="text-base font-bold text-red-700">{fmt(dashboard?.totalForfeitedAmount)} บาท</p>
        </div>
        <div className="rounded-lg border p-3 bg-card">
          <p className="text-xs text-muted-foreground">คงเหลือที่ต้องเก็บ</p>
          <p className="text-base font-bold text-slate-700">{fmt(dashboard?.remainingAmount)} บาท</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาห้อง / ชื่อผู้เช่า..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="สถานะทั้งหมด" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">สถานะทั้งหมด</SelectItem>
            {(Object.entries(STATUS_LABELS) as [DepositStatus, string][]).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={monthFilter} onValueChange={setMonthFilter}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="ทุกเดือน" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">ทุกเดือน</SelectItem>
            {MONTHS.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={yearFilter} onValueChange={setYearFilter}>
          <SelectTrigger className="w-[110px]"><SelectValue placeholder="ทุกปี" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">ทุกปี</SelectItem>
            {YEARS.map((y) => (
              <SelectItem key={y} value={y}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button variant="ghost" size="icon" onClick={clearFilters} title="ล้างตัวกรอง">
            <X className="w-4 h-4" />
          </Button>
        )}
        <Button variant="outline" size="icon" onClick={() => setShowLogs(true)} title="ประวัติการเปลี่ยนแปลง">
          <History className="w-4 h-4" />
        </Button>
        <Button onClick={() => { setEditRecord(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-1" />เพิ่มข้อมูล
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead className="bg-muted/50 text-muted-foreground text-xs">
            <tr>
              <th className="px-3 py-2.5 text-left font-medium">ห้อง</th>
              <th className="px-3 py-2.5 text-left font-medium">ชื่อผู้เช่า</th>
              <th className="px-3 py-2.5 text-right font-medium">เงินประกัน</th>
              <th className="px-3 py-2.5 text-left font-medium">วันรับเงิน</th>
              <th className="px-3 py-2.5 text-left font-medium">ครบสัญญา</th>
              <th className="px-3 py-2.5 text-center font-medium">สถานะ</th>
              <th className="px-3 py-2.5 text-right font-medium">คืนเงิน</th>
              <th className="px-3 py-2.5 text-right font-medium">ริบเงิน</th>
              <th className="px-3 py-2.5 text-center font-medium">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-muted-foreground text-sm">ไม่มีรายการ</td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2.5 font-medium">{r.roomNumber}</td>
                  <td className="px-3 py-2.5">{r.tenantName}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fmt(r.depositAmount)}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{thDate(r.depositDate)}</td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">{thDate(r.contractEndDate)}</td>
                  <td className="px-3 py-2.5 text-center">
                    <Badge variant="outline" className={`text-xs ${STATUS_COLORS[r.status] ?? ""}`}>
                      {STATUS_LABELS[r.status] ?? r.status}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-green-700">
                    {r.returnAmount != null ? fmt(r.returnAmount) : "–"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-red-700">
                    {r.forfeitAmount != null ? fmt(r.forfeitAmount) : "–"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setViewRecord(r)} title="ดู">
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditRecord(r); setShowForm(true); }} title="แก้ไข">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteRecord(r)} title="ลบ">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">แสดง {records.length} รายการ</p>

      {/* Dialogs */}
      <DepositFormDialog
        open={showForm}
        onClose={() => { setShowForm(false); setEditRecord(null); }}
        initial={editRecord}
        building={building}
        onSaved={handleSaved}
      />
      <ViewDialog record={viewRecord} onClose={() => setViewRecord(null)} />
      <DeleteConfirm record={deleteRecord} onClose={() => setDeleteRecord(null)} onDeleted={handleDeleted} />
      {showLogs && <LogsDialog onClose={() => setShowLogs(false)} />}
    </div>
  );
}
