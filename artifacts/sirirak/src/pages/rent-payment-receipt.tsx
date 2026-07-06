import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Printer, Download, X, Check } from "lucide-react";

// ─── types ────────────────────────────────────────────────────────────────────

export type ReceiptPayment = {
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

// ─── helpers ──────────────────────────────────────────────────────────────────

const THAI_MONTHS_FULL: Record<string, string> = {
  "01": "มกราคม", "02": "กุมภาพันธ์", "03": "มีนาคม",
  "04": "เมษายน",  "05": "พฤษภาคม",    "06": "มิถุนายน",
  "07": "กรกฎาคม", "08": "สิงหาคม",    "09": "กันยายน",
  "10": "ตุลาคม",  "11": "พฤศจิกายน",  "12": "ธันวาคม",
};

const THAI_MONTHS_SHORT: Record<string, string> = {
  "01": "ม.ค.", "02": "ก.พ.", "03": "มี.ค.", "04": "เม.ย.",
  "05": "พ.ค.", "06": "มิ.ย.", "07": "ก.ค.", "08": "ส.ค.",
  "09": "ก.ย.", "10": "ต.ค.", "11": "พ.ย.", "12": "ธ.ค.",
};

function formatMonthsFull(raw: string): string {
  try {
    const arr: MonthEntry[] = JSON.parse(raw);
    return arr.map(({ month, year }) => `${THAI_MONTHS_FULL[month] ?? month} ${year}`).join(", ");
  } catch {
    return raw;
  }
}

function formatMonthsShort(raw: string): string {
  try {
    const arr: MonthEntry[] = JSON.parse(raw);
    return arr.map(({ month, year }) => `${THAI_MONTHS_SHORT[month] ?? month} ${year}`).join(", ");
  } catch {
    return raw;
  }
}

function genReceiptNumber(id: number): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const seq = String(id).padStart(6, "0");
  return `RC-${y}${m}${d}-${seq}`;
}

function thaiDatetime(iso: string): { date: string; time: string } {
  const dt = new Date(iso);
  const d = dt.getDate();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const y = dt.getFullYear() + 543;
  const mo = THAI_MONTHS_FULL[m] ?? m;
  return {
    date: `${d} ${mo} ${y}`,
    time: dt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }),
  };
}

function todayThai(): string {
  const now = new Date();
  const d = now.getDate();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const y = now.getFullYear() + 543;
  const mo = THAI_MONTHS_FULL[m] ?? m;
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${d} ${mo} ${y}  เวลา ${hh}:${mm} น.`;
}

// ─── editable receipt data ────────────────────────────────────────────────────

type EditableFields = {
  receiptNumber: string;
  issueDate: string;
  recipient: string;
  notes: string;
};

// ─── Receipt document (printable) ─────────────────────────────────────────────

function ReceiptDocument({
  payment,
  fields,
}: {
  payment: ReceiptPayment;
  fields: EditableFields;
}) {
  const { date: transferDate, time: transferTime } = thaiDatetime(payment.createdAt);
  const monthsLabel = formatMonthsFull(payment.months);

  return (
    <div
      id="receipt-document"
      style={{
        fontFamily: "'Sarabun', 'Noto Sans Thai', sans-serif",
        background: "#fff",
        color: "#1a1a2e",
        width: "100%",
        maxWidth: "680px",
        margin: "0 auto",
        padding: "32px 36px",
        boxSizing: "border-box",
        fontSize: "13px",
        lineHeight: "1.6",
      }}
    >
      {/* Header */}
      <div style={{ borderBottom: "2px solid #1a56db", paddingBottom: "16px", marginBottom: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          {/* Left: logo + business info */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <img
              src="/sirirak-logo.png"
              alt="Sirirak Apartment Logo"
              style={{
                width: "80px",
                height: "80px",
                objectFit: "contain",
                flexShrink: 0,
                borderRadius: "50%",
              }}
            />
            <div>
              <div style={{ fontSize: "18px", fontWeight: "700", color: "#1a56db", letterSpacing: "0.3px" }}>
                Sirirak Apartment Songkhla
              </div>
              <div style={{ fontSize: "11px", color: "#555", marginTop: "4px", lineHeight: "1.7" }}>
                17/4 และ 17/5 ถนนราษฎร์อุทิศ 1 ตำบลบ่อยาง<br />
                อำเภอเมืองสงขลา จังหวัดสงขลา 90000<br />
                โทร: 093-7363396 (คุณเบส) · 082-8253916 (คุณนพ)
              </div>
            </div>
          </div>
          {/* Right: receipt title */}
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div style={{
              background: "#1a56db",
              color: "#fff",
              padding: "6px 16px",
              borderRadius: "6px",
              fontSize: "15px",
              fontWeight: "700",
              letterSpacing: "1px",
            }}>
              ใบรับเงิน
            </div>
            <div style={{ fontSize: "11px", color: "#888", marginTop: "3px", letterSpacing: "2px" }}>RECEIPT</div>
          </div>
        </div>
      </div>

      {/* Receipt meta */}
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "20px", flexWrap: "wrap", gap: "8px" }}>
        <div>
          <span style={{ color: "#888", fontSize: "11px" }}>เลขที่ใบรับเงิน</span>
          <div style={{ fontWeight: "700", fontSize: "14px", color: "#1a56db" }}>{fields.receiptNumber}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ color: "#888", fontSize: "11px" }}>วันที่ออกใบรับเงิน</span>
          <div style={{ fontWeight: "600", fontSize: "13px" }}>{fields.issueDate}</div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: "1px", background: "#e5e7eb", marginBottom: "16px" }} />

      {/* Payer & payment info side by side */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
        {/* Payer */}
        <div style={{ background: "#f8faff", border: "1px solid #dbeafe", borderRadius: "8px", padding: "12px" }}>
          <div style={{ fontSize: "11px", color: "#1a56db", fontWeight: "700", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            ข้อมูลผู้ชำระ
          </div>
          <Row label="ชื่อผู้เช่า" value={payment.name} />
          <Row label="อาคาร" value={`ตึก ${payment.building}`} />
          <Row label="ห้อง" value={payment.roomNumber} />
        </div>

        {/* Payment */}
        <div style={{ background: "#f8faff", border: "1px solid #dbeafe", borderRadius: "8px", padding: "12px" }}>
          <div style={{ fontSize: "11px", color: "#1a56db", fontWeight: "700", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            รายละเอียดการชำระ
          </div>
          <Row label="เดือนที่ชำระ" value={monthsLabel} />
          <Row label="วันที่โอน" value={transferDate} />
          <Row label="เวลาที่โอน" value={payment.transferTime ? `${payment.transferTime} น.` : transferTime} />
        </div>
      </div>

      {/* Payment status box */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        background: "#f0fdf4",
        border: "1px solid #86efac",
        borderRadius: "8px",
        padding: "12px 16px",
        marginBottom: "20px",
      }}>
        <div>
          <span style={{ fontSize: "11px", color: "#555" }}>สถานะ</span>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
            <span style={{
              background: "#16a34a",
              color: "#fff",
              borderRadius: "999px",
              padding: "2px 10px",
              fontSize: "12px",
              fontWeight: "600",
            }}>
              ✓ ชำระเงินเรียบร้อย
            </span>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: "1px", background: "#e5e7eb", marginBottom: "20px" }} />

      {/* Signature section */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "20px" }}>
        <div style={{ textAlign: "center", minWidth: "200px" }}>
          <div style={{ borderBottom: "1px dashed #aaa", marginBottom: "6px", paddingBottom: "24px" }} />
          <div style={{ fontSize: "12px", fontWeight: "600" }}>{fields.recipient}</div>
          <div style={{ fontSize: "11px", color: "#888" }}>ผู้รับเงิน</div>
        </div>
      </div>

      {/* Notes */}
      {fields.notes && (
        <div style={{
          background: "#fffbeb",
          border: "1px solid #fde68a",
          borderRadius: "6px",
          padding: "10px 14px",
          fontSize: "11px",
          color: "#78350f",
        }}>
          <span style={{ fontWeight: "600" }}>หมายเหตุ: </span>{fields.notes}
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: "24px", borderTop: "1px solid #e5e7eb", paddingTop: "12px", fontSize: "10px", color: "#aaa", textAlign: "center" }}>
        เอกสารนี้ออกโดยระบบบริหารจัดการ Sirirak Apartment Songkhla · {fields.receiptNumber}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", gap: "6px", marginBottom: "4px" }}>
      <span style={{ color: "#888", fontSize: "11px", minWidth: "80px", flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: "12px", fontWeight: "500", wordBreak: "break-word" }}>{value || "–"}</span>
    </div>
  );
}

// ─── edit fields dialog ────────────────────────────────────────────────────────

function EditFieldsDialog({
  fields,
  onSave,
  onClose,
}: {
  fields: EditableFields;
  onSave: (f: EditableFields) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<EditableFields>(fields);
  const set = (k: keyof EditableFields, v: string) => setDraft((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>แก้ไขข้อมูลใบรับเงิน</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground -mt-1">การแก้ไขนี้ไม่กระทบข้อมูลจริงในฐานข้อมูล</p>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label>เลขที่ใบรับเงิน</Label>
            <Input value={draft.receiptNumber} onChange={(e) => set("receiptNumber", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>วันที่ออกใบรับเงิน</Label>
            <Input value={draft.issueDate} onChange={(e) => set("issueDate", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>ผู้รับเงิน</Label>
            <Input value={draft.recipient} onChange={(e) => set("recipient", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>หมายเหตุ</Label>
            <Textarea rows={3} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button onClick={() => { onSave(draft); onClose(); }}>
            <Check className="w-4 h-4 mr-1" />บันทึก
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── main receipt preview dialog ─────────────────────────────────────────────

export function ReceiptPreviewDialog({
  payment,
  onClose,
}: {
  payment: ReceiptPayment;
  onClose: () => void;
}) {
  const [fields, setFields] = useState<EditableFields>(() => ({
    receiptNumber: genReceiptNumber(payment.id),
    issueDate: todayThai(),
    recipient: "น.ส. สุนันต์ทา ตั้งศิริรักษ์สกุล",
    notes: "ใบรับเงินฉบับนี้ออกโดยระบบบริหารจัดการ Sirirak Apartment Songkhla เพื่อใช้เป็นหลักฐานการรับชำระเงิน",
  }));
  const [showEdit, setShowEdit] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const printStyleRef = useRef<HTMLStyleElement | null>(null);

  // Inject @media print style when this dialog opens
  useEffect(() => {
    const style = document.createElement("style");
    style.innerHTML = `
      @media print {
        body * { visibility: hidden !important; }
        #receipt-print-root,
        #receipt-print-root * { visibility: visible !important; }
        #receipt-print-root {
          position: fixed !important;
          inset: 0 !important;
          background: #fff !important;
          z-index: 99999 !important;
          overflow: visible !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        #receipt-print-root .no-print { display: none !important; }
      }
    `;
    document.head.appendChild(style);
    printStyleRef.current = style;
    return () => {
      if (printStyleRef.current) {
        document.head.removeChild(printStyleRef.current);
        printStyleRef.current = null;
      }
    };
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    setPdfLoading(true);
    const printRoot = document.getElementById("receipt-print-root") as HTMLElement | null;
    let didShowRoot = false;
    try {
      const [html2canvasModule, jsPDFModule] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const html2canvas = html2canvasModule.default;
      const jsPDF = jsPDFModule.default;

      // Temporarily render receipt root off-screen so html2canvas gets full layout
      if (printRoot) {
        printRoot.style.display = "block";
        printRoot.style.position = "fixed";
        printRoot.style.top = "-9999px";
        printRoot.style.left = "0";
        printRoot.style.width = "700px";
        printRoot.style.background = "#fff";
        printRoot.style.zIndex = "-1";
        didShowRoot = true;
        // Let browser lay out
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }

      const el = document.getElementById("receipt-document");
      if (!el) return;

      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        windowWidth: 700,
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      const pdfPageH = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, "PNG", 0, 0, pdfW, Math.min(pdfH, pdfPageH));

      // Use Blob URL + <a> for reliable download on desktop & mobile
      const months = formatMonthsShort(payment.months);
      const filename = `Receipt-Room${payment.roomNumber}-${months.replace(/\s/g, "")}.pdf`;
      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      console.error("PDF generation failed", err);
      alert("ไม่สามารถสร้าง PDF ได้\nกรุณาลองใช้ปุ่ม 'พิมพ์' แล้วเลือก 'บันทึกเป็น PDF' แทน");
    } finally {
      // Restore print root to hidden
      if (printRoot && didShowRoot) {
        printRoot.style.display = "none";
        printRoot.style.position = "";
        printRoot.style.top = "";
        printRoot.style.left = "";
        printRoot.style.width = "";
        printRoot.style.background = "";
        printRoot.style.zIndex = "";
      }
      setPdfLoading(false);
    }
  };

  return (
    <>
      {/* Print root — only this div is visible during @media print */}
      <div id="receipt-print-root" style={{ display: "none" }}>
        <ReceiptDocument payment={payment} fields={fields} />
      </div>

      <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-w-3xl max-h-[95vh] overflow-y-auto p-0">
          {/* Toolbar */}
          <div className="no-print sticky top-0 z-10 bg-background border-b px-5 py-3 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-sm font-semibold">ตัวอย่างใบรับเงิน (Print Preview)</h2>
              <p className="text-xs text-muted-foreground">ห้อง {payment.roomNumber} · {payment.name}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => setShowEdit(true)}>
                <Pencil className="w-3.5 h-3.5 mr-1" />แก้ไขข้อมูล
              </Button>
              <Button size="sm" variant="outline" onClick={handlePrint}>
                <Printer className="w-3.5 h-3.5 mr-1" />พิมพ์
              </Button>
              <Button size="sm" variant="outline" onClick={handleDownloadPdf} disabled={pdfLoading}>
                <Download className="w-3.5 h-3.5 mr-1" />
                {pdfLoading ? "กำลังสร้าง..." : "ดาวน์โหลด PDF"}
              </Button>
              <Button size="sm" variant="ghost" onClick={onClose}>
                <X className="w-3.5 h-3.5 mr-1" />ปิด
              </Button>
            </div>
          </div>

          {/* Receipt preview */}
          <div className="p-5">
            <div className="shadow-lg rounded-lg overflow-hidden border border-border bg-white">
              <ReceiptDocument payment={payment} fields={fields} />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {showEdit && (
        <EditFieldsDialog
          fields={fields}
          onSave={setFields}
          onClose={() => setShowEdit(false)}
        />
      )}
    </>
  );
}
