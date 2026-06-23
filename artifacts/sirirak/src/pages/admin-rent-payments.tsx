import { useState } from "react";
import { useListRentPayments } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExternalLink, ChevronDown, ChevronUp } from "lucide-react";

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

function formatMonths(months: string): string {
  try {
    const arr: Array<{ month: string; year: string }> = JSON.parse(months);
    return arr.map(({ month, year }) => `${THAI_MONTHS[month] ?? month} ${year}`).join(", ");
  } catch {
    return months;
  }
}

function SlipLink({ path, index }: { path: string; index: number }) {
  return (
    <a
      href={`/api/storage/objects${path}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
    >
      <ExternalLink className="w-3 h-3" />
      สลิปที่ {index + 1}
    </a>
  );
}

function RentPaymentDetailModal({ payment, onClose }: { payment: RentPayment | null; onClose: () => void }) {
  if (!payment) return null;

  let slipPathArr: string[] = [];
  try { slipPathArr = JSON.parse(payment.slipPaths); } catch { /* */ }

  return (
    <Dialog open={!!payment} onOpenChange={onClose}>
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

          {slipPathArr.length > 0 && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs font-medium">สลิปการโอนเงิน</p>
              <div className="flex flex-wrap gap-2">
                {slipPathArr.map((p, i) => <SlipLink key={i} path={p} index={i} />)}
              </div>
              {/* Image previews */}
              <div className="flex flex-wrap gap-2 mt-2">
                {slipPathArr.map((p, i) => (
                  <a key={i} href={`/api/storage/objects${p}`} target="_blank" rel="noopener noreferrer">
                    <img
                      src={`/api/storage/objects${p}`}
                      alt={`สลิปที่ ${i + 1}`}
                      className="w-24 h-24 object-cover rounded-lg border hover:opacity-80 transition-opacity"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BuildingTable({ building, payments, onSelect }: {
  building: string;
  payments: RentPayment[];
  onSelect: (p: RentPayment) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="rounded-xl border overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/50 hover:bg-muted text-sm font-semibold"
      >
        <span>ตึก {building} ({payments.length} รายการ)</span>
        {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
      </button>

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
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  let slipCount = 0;
                  try { slipCount = JSON.parse(p.slipPaths).length; } catch { /* */ }
                  return (
                    <tr
                      key={p.id}
                      className="border-t hover:bg-accent/50 cursor-pointer transition-colors"
                      onClick={() => onSelect(p)}
                    >
                      <td className="px-3 py-2 font-medium text-primary hover:underline">{p.name}</td>
                      <td className="px-3 py-2">{p.roomNumber}</td>
                      <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">{formatMonths(p.months)}</td>
                      <td className="px-3 py-2 hidden md:table-cell text-muted-foreground">
                        {new Date(p.createdAt).toLocaleDateString("th-TH")} {p.transferTime} น.
                      </td>
                      <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">
                        {slipCount > 0 ? `${slipCount} รูป` : "-"}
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

export function AdminRentPaymentsSection() {
  const { data: payments = [], isLoading } = useListRentPayments<RentPayment[]>();
  const [selectedPayment, setSelectedPayment] = useState<RentPayment | null>(null);

  const buildingA = payments.filter((p) => p.building === "A");
  const buildingB = payments.filter((p) => p.building === "B");

  if (isLoading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">กำลังโหลด...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">ลูกค้าเก่าโอนชำระค่าเช่า</h2>
        <p className="text-xs text-muted-foreground mt-0.5">รายการชำระค่าเช่าออนไลน์ทั้งหมด (กดชื่อเพื่อดูรายละเอียด)</p>
      </div>

      <BuildingTable building="A" payments={buildingA} onSelect={setSelectedPayment} />
      <BuildingTable building="B" payments={buildingB} onSelect={setSelectedPayment} />

      <RentPaymentDetailModal payment={selectedPayment} onClose={() => setSelectedPayment(null)} />
    </div>
  );
}
