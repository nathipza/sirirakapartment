import { useState } from "react";
import { useListRentPayments, useUpdateRentPayment, useDeleteRentPayment } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronDown, ChevronUp, Pencil, Trash2, History, ArrowLeft, Printer } from "lucide-react";
import { ReceiptPreviewDialog } from "@/pages/rent-payment-receipt";
import type { ReceiptPayment } from "@/pages/rent-payment-receipt";
import { DocThumbnail } from "@/components/doc-thumbnail";

const THAI_MONTHS: Record<string, string> = {
  "01": "มกราคม", "02": "กุมภาพันธ์", "03": "มีนาคม",
  "04": "เมษายน", "05": "พฤษภาคม", "06": "มิถุนายน",
  "07": "กรกฎาคม", "08": "สิงหาคม", "09": "กันยายน",
  "10": "ตุลาคม", "11": "พฤศจิกายน", "12": "ธันวาคม",
};

type RentPayment = {
  id: number;
  name: string;
  phone: string;
  building: string;
  roomNumber: string;
  months: string;
  transferTime: string;
  slipPaths: string;
  createdAt: string;
};

type MonthEntry = { month: string; year: string };

const CURRENT_YEAR_BE = (new Date().getFullYear() + 543).toString();
const MONTHS_LIST = [
  { value: "01", label: "มกราคม" }, { value: "02", label: "กุมภาพันธ์" },
  { value: "03", label: "มีนาคม" }, { value: "04", label: "เมษายน" },
  { value: "05", label: "พฤษภาคม" }, { value: "06", label: "มิถุนายน" },
  { value: "07", label: "กรกฎาคม" }, { value: "08", label: "สิงหาคม" },
  { value: "09", label: "กันยายน" }, { value: "10", label: "ตุลาคม" },
  { value: "11", label: "พฤศจิกายน" }, { value: "12", label: "ธันวาคม" },
];
const ROOMS = ["101","102","103","201","202","203","301","302","303","401","402","403"];

function formatMonths(months: string): string {
  try {
    const arr: MonthEntry[] = JSON.parse(months);
    return arr.map(({ month, year }) => `${THAI_MONTHS[month] ?? month} ${year}`).join(", ");
  } catch {
    return months;
  }
}

function slipPaths(raw: string): string[] {
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

/* ─── Edit Modal ──────────────────────────────────────────────── */
function EditModal({ payment, onClose }: { payment: RentPayment; onClose: () => void }) {
  const qc = useQueryClient();
  const update = useUpdateRentPayment();

  const [name, setName] = useState(payment.name);
  const [phone, setPhone] = useState(payment.phone);
  const [building, setBuilding] = useState<"A" | "B">(payment.building as "A" | "B");
  const [room, setRoom] = useState(payment.roomNumber);
  const [transferTime, setTransferTime] = useState(payment.transferTime);
  const [selectedMonths, setSelectedMonths] = useState<MonthEntry[]>(() => {
    try { return JSON.parse(payment.months) as MonthEntry[]; } catch { return []; }
  });

  function toggleMonth(value: string) {
    setSelectedMonths((prev) => {
      const exists = prev.find((m) => m.month === value);
      if (exists) return prev.filter((m) => m.month !== value);
      return [...prev, { month: value, year: CURRENT_YEAR_BE }];
    });
  }
  function setMonthYear(value: string, year: string) {
    setSelectedMonths((prev) => prev.map((m) => m.month === value ? { ...m, year } : m));
  }

  function handleSave() {
    update.mutate(
      {
        id: payment.id,
        data: {
          name: name.trim(),
          phone: phone.trim(),
          building,
          roomNumber: room,
          months: JSON.stringify(selectedMonths),
          transferTime: transferTime.trim(),
          slipPaths: payment.slipPaths,
        },
      },
      {
        onSuccess: () => {
          void qc.invalidateQueries({ queryKey: ["listRentPayments"] });
          onClose();
        },
      }
    );
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>แก้ไขข้อมูลการชำระค่าเช่า</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">ชื่อ-นามสกุล</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">เบอร์โทรศัพท์</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">ตึก</Label>
            <div className="flex gap-2">
              {(["A", "B"] as const).map((b) => (
                <button key={b} type="button" onClick={() => setBuilding(b)}
                  className={`flex-1 rounded-lg border py-2 text-sm font-semibold transition-colors ${building === b ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-accent"}`}>
                  ตึก {b}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">ห้อง</Label>
            <div className="grid grid-cols-6 gap-1.5">
              {ROOMS.map((r) => (
                <button key={r} type="button" onClick={() => setRoom(r)}
                  className={`rounded border py-1 text-xs font-medium transition-colors ${room === r ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-accent"}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">เวลาโอน (HH:MM)</Label>
            <Input value={transferTime} onChange={(e) => setTransferTime(e.target.value)} placeholder="14:30" className="w-32" />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">เดือนที่ชำระ</Label>
            <div className="grid grid-cols-2 gap-1">
              {MONTHS_LIST.map(({ value, label }) => {
                const sel = selectedMonths.find((m) => m.month === value);
                return (
                  <div key={value}>
                    <label className="flex items-center gap-2 cursor-pointer text-xs">
                      <input type="checkbox" checked={!!sel} onChange={() => toggleMonth(value)} className="accent-primary" />
                      <span>{label}</span>
                      {sel && (
                        <Input value={sel.year} onChange={(e) => setMonthYear(value, e.target.value)}
                          className="w-16 h-6 text-xs" inputMode="numeric" maxLength={4} />
                      )}
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>ยกเลิก</Button>
            <Button className="flex-1" onClick={handleSave} disabled={update.isPending}>
              {update.isPending ? "กำลังบันทึก..." : "บันทึก"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Delete Confirm ──────────────────────────────────────────── */
function DeleteConfirm({ payment, onClose }: { payment: RentPayment; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useDeleteRentPayment();

  function handleDelete() {
    del.mutate(
      { id: payment.id },
      {
        onSuccess: () => {
          void qc.invalidateQueries({ queryKey: ["listRentPayments"] });
          onClose();
        },
      }
    );
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader>
          <DialogTitle className="text-red-600">🗑️ ยืนยันการลบ</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-foreground mt-1">
          ต้องการลบรายการชำระค่าเช่าของ <strong>{payment.name}</strong> ({formatMonths(payment.months)}) ใช่หรือไม่?
        </p>
        <p className="text-xs text-muted-foreground mt-1">การลบไม่สามารถย้อนกลับได้</p>
        <div className="flex gap-2 mt-4">
          <Button variant="outline" className="flex-1" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" className="flex-1" onClick={handleDelete} disabled={del.isPending}>
            {del.isPending ? "กำลังลบ..." : "ลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Detail Modal ────────────────────────────────────────────── */
function DetailModal({ payment, onClose }: { payment: RentPayment; onClose: () => void }) {
  const paths = slipPaths(payment.slipPaths);
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>รายละเอียด: {payment.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">ชื่อ-นามสกุล</p>
              <p className="font-medium">{payment.name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">เบอร์โทร</p>
              <p className="font-medium">{payment.phone}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">ตึก</p>
              <p className="font-medium">ตึก {payment.building}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">ห้อง</p>
              <p className="font-medium">{payment.roomNumber}</p>
            </div>
            <div className="col-span-2 space-y-1">
              <p className="text-muted-foreground text-xs">เดือนที่ชำระ</p>
              <p className="font-medium">{formatMonths(payment.months)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">เวลาโอน</p>
              <p className="font-medium">{payment.transferTime} น.</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">วันที่ส่งข้อมูล</p>
              <p className="font-medium">{new Date(payment.createdAt).toLocaleString("th-TH")}</p>
            </div>
          </div>
          {paths.length > 0 && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs font-medium">สลิปการโอนเงิน</p>
              <div className="flex flex-wrap gap-3">
                {paths.map((p, i) => (
                  <DocThumbnail key={i} label={`สลิปที่ ${i + 1}`} path={p} />
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Customer History View ───────────────────────────────────── */
type CustomerGroup = { name: string; phone: string; room: string; payments: RentPayment[] };

function CustomerHistoryView({ building, payments, onBack }: {
  building: string;
  payments: RentPayment[];
  onBack: () => void;
}) {
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [detailPayment, setDetailPayment] = useState<RentPayment | null>(null);

  // Group by name
  const grouped = payments.reduce<Record<string, CustomerGroup>>((acc, p) => {
    if (!acc[p.name]) acc[p.name] = { name: p.name, phone: p.phone, room: p.roomNumber, payments: [] };
    acc[p.name]!.payments.push(p);
    return acc;
  }, {});
  const customers = Object.values(grouped).sort((a, b) => a.name.localeCompare(b.name, "th"));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-primary hover:underline">
          <ArrowLeft className="w-4 h-4" />กลับ
        </button>
        <h3 className="text-sm font-semibold">ประวัติการโอนย้อนหลัง — ตึก {building} ({customers.length} ราย)</h3>
      </div>

      {customers.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-6">ยังไม่มีข้อมูล</p>
      )}

      {customers.map((cust) => {
        const isOpen = expandedCustomer === cust.name;
        const totalMonths = cust.payments.reduce((sum, p) => {
          try { return sum + (JSON.parse(p.months) as MonthEntry[]).length; } catch { return sum; }
        }, 0);
        return (
          <div key={cust.name} className="rounded-xl border overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandedCustomer(isOpen ? null : cust.name)}
              className="w-full flex items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted text-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="text-left min-w-0">
                  <p className="font-semibold truncate">{cust.name}</p>
                  <p className="text-xs text-muted-foreground">ห้อง {cust.room} · {cust.phone}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                  {cust.payments.length} ครั้ง / {totalMonths} เดือน
                </span>
                {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {isOpen && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/20">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">#</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">เดือนที่ชำระ</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">เวลาโอน</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">วันที่ส่งข้อมูล</th>
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">สลิป</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...cust.payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((p, idx) => {
                      const paths2 = slipPaths(p.slipPaths);
                      return (
                        <tr key={p.id} className="border-t hover:bg-accent/40 cursor-pointer" onClick={() => setDetailPayment(p)}>
                          <td className="px-3 py-2 text-muted-foreground">{cust.payments.length - idx}</td>
                          <td className="px-3 py-2 font-medium text-primary hover:underline">{formatMonths(p.months)}</td>
                          <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">{p.transferTime} น.</td>
                          <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">
                            {new Date(p.createdAt).toLocaleDateString("th-TH")}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">{paths2.length > 0 ? `${paths2.length} รูป` : "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {detailPayment && <DetailModal payment={detailPayment} onClose={() => setDetailPayment(null)} />}
    </div>
  );
}

/* ─── Building Table ──────────────────────────────────────────── */
function BuildingTable({ building, payments, onEdit, onDelete, onDetail, onHistory, onPrint }: {
  building: string;
  payments: RentPayment[];
  onEdit: (p: RentPayment) => void;
  onDelete: (p: RentPayment) => void;
  onDetail: (p: RentPayment) => void;
  onHistory: () => void;
  onPrint: (p: RentPayment) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="rounded-xl border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-muted/50">
        <button type="button" onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 text-sm font-semibold flex-1 text-left hover:text-primary transition-colors">
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          ตึก {building} ({payments.length} รายการ)
        </button>
        <button
          type="button"
          onClick={onHistory}
          className="flex items-center gap-1.5 text-xs text-primary hover:underline shrink-0 ml-3"
        >
          <History className="w-3.5 h-3.5" />ประวัติย้อนหลังรายบุคคล
        </button>
      </div>

      {!collapsed && (
        payments.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">ยังไม่มีรายการ</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/30">
                <tr>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">ชื่อ-นามสกุล</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">ห้อง</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">เดือนที่จ่าย</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden md:table-cell">วันที่/เวลาโอน</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">สลิป</th>
                  <th className="text-center px-3 py-2 font-medium text-muted-foreground">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const paths2 = slipPaths(p.slipPaths);
                  return (
                    <tr key={p.id} className="border-t hover:bg-accent/30 transition-colors">
                      <td className="px-3 py-2">
                        <button onClick={() => onDetail(p)} className="font-medium text-primary hover:underline text-left">
                          {p.name}
                        </button>
                      </td>
                      <td className="px-3 py-2">{p.roomNumber}</td>
                      <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">{formatMonths(p.months)}</td>
                      <td className="px-3 py-2 hidden md:table-cell text-muted-foreground">
                        {new Date(p.createdAt).toLocaleDateString("th-TH")} {p.transferTime} น.
                      </td>
                      <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">
                        {paths2.length > 0 ? `${paths2.length} รูป` : "-"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onEdit(p)}
                            className="p-1.5 rounded hover:bg-blue-50 hover:text-blue-600 text-muted-foreground transition-colors"
                            title="แก้ไข"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDelete(p)}
                            className="p-1.5 rounded hover:bg-red-50 hover:text-red-600 text-muted-foreground transition-colors"
                            title="ลบ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onPrint(p)}
                            className="p-1.5 rounded hover:bg-green-50 hover:text-green-700 text-muted-foreground transition-colors"
                            title="พิมพ์ใบรับเงิน"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

/* ─── Main Section ────────────────────────────────────────────── */
export function AdminRentPaymentsSection() {
  const { data: payments = [], isLoading } = useListRentPayments<RentPayment[]>(
    undefined,
    { query: { queryKey: ["listRentPayments"], refetchInterval: 5000, refetchOnWindowFocus: true } }
  );

  const [detailPayment, setDetailPayment] = useState<RentPayment | null>(null);
  const [editPayment, setEditPayment] = useState<RentPayment | null>(null);
  const [deletePayment, setDeletePayment] = useState<RentPayment | null>(null);
  const [historyBuilding, setHistoryBuilding] = useState<"A" | "B" | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<ReceiptPayment | null>(null);

  const buildingA = payments.filter((p) => p.building === "A");
  const buildingB = payments.filter((p) => p.building === "B");

  if (isLoading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">กำลังโหลด...</div>;
  }

  if (historyBuilding) {
    return (
      <CustomerHistoryView
        building={historyBuilding}
        payments={payments.filter((p) => p.building === historyBuilding)}
        onBack={() => setHistoryBuilding(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">ลูกค้าเก่าโอนชำระค่าเช่า</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          รายการชำระค่าเช่าออนไลน์ทั้งหมด · กดชื่อเพื่อดูรายละเอียด · กด <Pencil className="w-3 h-3 inline" /> แก้ไข · กด <Trash2 className="w-3 h-3 inline" /> ลบ
        </p>
      </div>

      <BuildingTable
        building="A"
        payments={buildingA}
        onDetail={setDetailPayment}
        onEdit={setEditPayment}
        onDelete={setDeletePayment}
        onHistory={() => setHistoryBuilding("A")}
        onPrint={setReceiptPayment}
      />
      <BuildingTable
        building="B"
        payments={buildingB}
        onDetail={setDetailPayment}
        onEdit={setEditPayment}
        onDelete={setDeletePayment}
        onHistory={() => setHistoryBuilding("B")}
        onPrint={setReceiptPayment}
      />

      {detailPayment && <DetailModal payment={detailPayment} onClose={() => setDetailPayment(null)} />}
      {editPayment && <EditModal payment={editPayment} onClose={() => setEditPayment(null)} />}
      {deletePayment && <DeleteConfirm payment={deletePayment} onClose={() => setDeletePayment(null)} />}
      {receiptPayment && <ReceiptPreviewDialog payment={receiptPayment} onClose={() => setReceiptPayment(null)} />}
    </div>
  );
}
