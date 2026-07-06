import { useState, useEffect, memo, Component, type ReactNode, type ErrorInfo } from "react";
import { useListTenants, useUpdateTenantStatus, useUpdateTenant, useGetTenantStats, useDeleteTenant, getListTenantsQueryKey, getGetTenantStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAdminAuth, getStoredToken } from "@/hooks/use-admin-auth";
import { AdminLogin } from "@/pages/admin-login";
import { AdminRoomsSection } from "@/pages/admin-rooms";
import { AdminResidentsSection } from "@/pages/admin-residents";
import { AdminSettingsSection } from "@/pages/admin-settings";
import { AdminEmployeesSection } from "@/pages/admin-employees";
import { AdminRentPaymentsSection } from "@/pages/admin-rent-payments";
import { AdminEmailRemindersSection } from "@/pages/admin-email-reminders";
import { AdminIncomeExpenseSection } from "@/pages/admin-income-expense";
import { AdminOperatingExpensesSection } from "@/pages/admin-operating-expenses";
import { AdminProfitLossSection } from "@/pages/admin-profit-loss";
import { AdminSecurityDepositSection } from "@/pages/admin-security-deposit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, ArrowLeft, LogOut, Eye, CheckCircle, XCircle, BedDouble, Users, UserCog, Settings, Trash2, Loader2, Briefcase, Pencil } from "lucide-react";
import { DocThumbnail } from "@/components/doc-thumbnail";
import { Label } from "@/components/ui/label";

class IEErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[IEErrorBoundary]", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="p-4 border border-destructive rounded-md bg-destructive/10 text-destructive text-sm space-y-1">
          <p className="font-medium">เกิดข้อผิดพลาดในส่วนรายรับรายจ่าย</p>
          <p className="font-mono text-xs break-all">{this.state.error}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

type Tenant = {
  id: number;
  prefix: string;
  firstName: string;
  lastName: string;
  idCardNumber: string;
  birthDate: string;
  nationality: string;
  phone: string;
  email: string;
  lineId?: string | null;
  whatsapp?: string | null;
  addressHouseNumber: string;
  addressMoo?: string | null;
  addressSoi?: string | null;
  addressRoad?: string | null;
  addressSubdistrict?: string | null;
  addressDistrict: string;
  addressProvince: string;
  addressPostalCode?: string | null;
  addressCountry: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  building: string;
  roomNumber: string;
  moveInDate: string;
  rentalDuration: string;
  smoking: boolean;
  consentPrivacy: boolean;
  consentRentalAgreement: boolean;
  consentRefundPolicy: boolean;
  consentRules: boolean;
  paymentStatus: string;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  passportImagePath?: string | null;
  carRegistrationImagePath?: string | null;
  motorcycleRegistrationImagePath?: string | null;
  depositSlipPath?: string | null;
  rentSlipPath?: string | null;
  coResidentFirstName?: string | null;
  coResidentLastName?: string | null;
  paymentDepositAmount?: string | null;
  paymentAdvanceAmount?: string | null;
  paymentRentAmount?: string | null;
  paymentOtherAmount?: string | null;
  depositSlipPaths?: string | null;
  createdAt: string;
};

type HistoryEntry = {
  id: number;
  tenantId: number;
  editedBy: "customer" | "admin";
  changes: Array<{ field: string; label: string; oldValue: string; newValue: string }>;
  editedAt: string;
};

function statusLabel(status: string) {
  switch (status) {
    case "confirmed": return "ยืนยันแล้ว";
    case "rejected": return "ปฏิเสธ";
    default: return "รอดำเนินการ";
  }
}

function StatusBadge({ status }: { status: string }) {
  if (status === "confirmed") {
    return <Badge className="bg-green-100 text-green-800 border border-green-200 hover:bg-green-100" data-testid={`status-${status}`}>{statusLabel(status)}</Badge>;
  }
  if (status === "rejected") {
    return <Badge className="bg-red-100 text-red-800 border border-red-200 hover:bg-red-100" data-testid={`status-${status}`}>{statusLabel(status)}</Badge>;
  }
  return <Badge className="bg-yellow-100 text-yellow-800 border border-yellow-200 hover:bg-yellow-100" data-testid={`status-${status}`}>{statusLabel(status)}</Badge>;
}


function TenantDetailModal({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!tenant) { setHistory([]); return; }
    setHistoryLoading(true);
    fetch(`/api/tenants/${tenant.id}/history`, {
        headers: { Authorization: `Bearer ${getStoredToken() ?? ""}` },
      })
      .then((r) => r.json())
      .then((data) => setHistory(Array.isArray(data) ? (data as HistoryEntry[]) : []))
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false));
  }, [tenant?.id]);

  if (!tenant) return null;

  const fullAddress = [
    tenant.addressHouseNumber,
    tenant.addressMoo ? `หมู่ ${tenant.addressMoo}` : null,
    tenant.addressSoi ? `ซอย ${tenant.addressSoi}` : null,
    tenant.addressRoad ? `ถนน ${tenant.addressRoad}` : null,
    tenant.addressSubdistrict ? `ต.${tenant.addressSubdistrict}` : null,
    `อ.${tenant.addressDistrict}`,
    `จ.${tenant.addressProvince}`,
    tenant.addressPostalCode,
    tenant.addressCountry,
  ].filter(Boolean).join(" ");

  return (
    <Dialog open={!!tenant} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg">
            ข้อมูลผู้เช่า: {tenant.prefix}{tenant.firstName} {tenant.lastName}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-5 text-sm">
          <Section title="ข้อมูลส่วนตัว">
            <Row label="ชื่อ-นามสกุล" value={`${tenant.prefix}${tenant.firstName} ${tenant.lastName}`} />
            <Row label="เลขบัตร/หนังสือเดินทาง" value={tenant.idCardNumber} />
            <Row label="วันเกิด" value={tenant.birthDate} />
            <Row label="สัญชาติ" value={tenant.nationality} />
            {(tenant.coResidentFirstName || tenant.coResidentLastName) && (
              <Row
                label="ผู้อยู่ร่วมห้อง"
                value={`${tenant.coResidentFirstName ?? ""} ${tenant.coResidentLastName ?? ""}`.trim()}
              />
            )}
          </Section>
          <Section title="ข้อมูลการติดต่อ">
            <Row label="เบอร์โทรศัพท์" value={tenant.phone} />
            <Row label="อีเมล" value={tenant.email} />
            {tenant.lineId && <Row label="LINE ID" value={tenant.lineId} />}
            {tenant.whatsapp && <Row label="WhatsApp" value={tenant.whatsapp} />}
          </Section>
          <Section title="ที่อยู่">
            <Row label="ที่อยู่" value={fullAddress} />
          </Section>
          <Section title="ผู้ติดต่อฉุกเฉิน">
            <Row label="ชื่อ-นามสกุล" value={tenant.emergencyContactName} />
            <Row label="ความสัมพันธ์" value={tenant.emergencyContactRelation} />
            <Row label="เบอร์โทรศัพท์" value={tenant.emergencyContactPhone} />
          </Section>
          <Section title="ข้อมูลการเช่าห้อง">
            <Row label="อาคาร" value={tenant.building} />
            <Row label="ห้อง" value={tenant.roomNumber} />
            <Row label="วันที่เข้าอยู่" value={tenant.moveInDate} />
            <Row label="ระยะเวลาเช่า" value={tenant.rentalDuration} />
            <Row label="สูบบุหรี่" value={tenant.smoking ? "🚬 ใช่" : "✅ ไม่สูบบุหรี่"} />
            <Row label="สถานะ" value={<StatusBadge status={tenant.paymentStatus} />} />
          </Section>
          <Section title="การยินยอม">
            <Row label="ยินยอมเก็บข้อมูลส่วนบุคคล" value={tenant.consentPrivacy ? "✅ ยินยอม" : "❌ ไม่ยินยอม"} />
            <Row label="ยอมรับข้อตกลงการเช่า" value={tenant.consentRentalAgreement ? "✅ ยืนยัน" : "❌ ไม่ยืนยัน"} />
            <Row label="ยอมรับเงื่อนไขการคืนเงิน" value={tenant.consentRefundPolicy ? "✅ ยืนยัน" : "❌ ไม่ยืนยัน"} />
            <Row label="ยอมรับกฎระเบียบหอพัก" value={tenant.consentRules ? "✅ ยืนยัน" : "❌ ไม่ยืนยัน"} />
          </Section>
          <Section title="ยอดชำระเงิน">
            <Row
              label="ค่าประกัน"
              value={tenant.paymentDepositAmount ? `${Number(tenant.paymentDepositAmount).toLocaleString("th-TH")} บาท` : "-"}
            />
            <Row
              label="ค่าล่วงหน้า"
              value={tenant.paymentAdvanceAmount ? `${Number(tenant.paymentAdvanceAmount).toLocaleString("th-TH")} บาท` : "-"}
            />
            <Row
              label="ค่าเช่า"
              value={tenant.paymentRentAmount ? `${Number(tenant.paymentRentAmount).toLocaleString("th-TH")} บาท` : "-"}
            />
            <Row
              label="ค่าอื่นๆ"
              value={tenant.paymentOtherAmount ? `${Number(tenant.paymentOtherAmount).toLocaleString("th-TH")} บาท` : "-"}
            />
          </Section>
          <Section title="สลิปการชำระเงิน / เอกสารแนบ">
            <div className="col-span-2 flex flex-wrap gap-3">
              {tenant.depositSlipPaths && (() => {
                try {
                  const paths: string[] = JSON.parse(tenant.depositSlipPaths);
                  return paths.map((p, i) => <DocThumbnail key={i} label={`สลิปที่ ${i + 1}`} path={p} />);
                } catch { return null; }
              })()}
              <DocThumbnail label="สลิปการโอนเงิน" path={tenant.depositSlipPath} />
              <DocThumbnail label="สลิปค่าเช่า" path={tenant.rentSlipPath} />
              <DocThumbnail label="บัตรประชาชน" path={tenant.idCardImagePath} />
              <DocThumbnail label="ทะเบียนบ้าน" path={tenant.houseRegistrationImagePath} />
              <DocThumbnail label="หนังสือเดินทาง" path={tenant.passportImagePath} />
              <DocThumbnail label="ทะเบียนรถยนต์" path={tenant.carRegistrationImagePath} />
              <DocThumbnail label="ทะเบียนรถจักรยานยนต์" path={tenant.motorcycleRegistrationImagePath} />
              {!tenant.depositSlipPaths && !tenant.depositSlipPath && !tenant.rentSlipPath &&
               !tenant.idCardImagePath && !tenant.houseRegistrationImagePath && !tenant.passportImagePath &&
               !tenant.carRegistrationImagePath && !tenant.motorcycleRegistrationImagePath && (
                <span className="text-muted-foreground text-sm">ไม่มีเอกสารแนบ</span>
              )}
            </div>
          </Section>
          <Section title="ประวัติการแก้ไขข้อมูล">
            {historyLoading ? (
              <div className="col-span-2 flex justify-center py-3">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : history.length === 0 ? (
              <p className="col-span-2 text-sm text-muted-foreground">ยังไม่มีประวัติการแก้ไข</p>
            ) : (
              <div className="col-span-2 space-y-3">
                {history.map((h) => (
                  <div key={h.id} className="border border-border rounded-md overflow-hidden text-xs">
                    <div className={`flex items-center gap-2 px-3 py-2 font-medium ${h.editedBy === "customer" ? "bg-blue-50 text-blue-700" : "bg-orange-50 text-orange-700"}`}>
                      <span>{h.editedBy === "customer" ? "👤 ลูกค้า" : "🔑 ผู้ดูแลระบบ"}</span>
                      <span className="text-muted-foreground font-normal">·</span>
                      <span className="font-normal text-foreground">{new Date(h.editedAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="bg-muted/50 text-muted-foreground">
                          <th className="text-left px-3 py-1.5 font-medium w-1/4">ฟิลด์</th>
                          <th className="text-left px-3 py-1.5 font-medium w-[37%]">ข้อมูลเดิม</th>
                          <th className="text-left px-3 py-1.5 font-medium w-[37%]">ข้อมูลใหม่</th>
                        </tr>
                      </thead>
                      <tbody>
                        {h.changes.map((c, i) => (
                          <tr key={i} className="border-t border-border">
                            <td className="px-3 py-1.5 text-muted-foreground">{c.label}</td>
                            <td className="px-3 py-1.5 text-red-600 line-through">{c.oldValue || "—"}</td>
                            <td className="px-3 py-1.5 text-green-700 font-medium">{c.newValue || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </Section>
          <p className="text-xs text-muted-foreground">วันที่ลงทะเบียน: {new Date(tenant.createdAt).toLocaleString("th-TH")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-semibold text-foreground border-b border-border pb-1 mb-2">{title}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-foreground font-medium text-sm">{value || "-"}</p>
    </div>
  );
}

const FormField = memo(function FormField({ label, type = "text", placeholder = "", value, onChange }: {
  label: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
});

function EditTenantDialog({ tenant, onClose, onSaved }: {
  tenant: Tenant;
  onClose: () => void;
  onSaved: (updated: Tenant) => void;
}) {
  const qc = useQueryClient();
  const updateTenant = useUpdateTenant();
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    prefix: tenant.prefix ?? "",
    firstName: tenant.firstName ?? "",
    lastName: tenant.lastName ?? "",
    idCardNumber: tenant.idCardNumber ?? "",
    birthDate: tenant.birthDate ?? "",
    nationality: tenant.nationality ?? "",
    phone: tenant.phone ?? "",
    email: tenant.email ?? "",
    lineId: tenant.lineId ?? "",
    whatsapp: tenant.whatsapp ?? "",
    addressHouseNumber: tenant.addressHouseNumber ?? "",
    addressMoo: tenant.addressMoo ?? "",
    addressSoi: tenant.addressSoi ?? "",
    addressRoad: tenant.addressRoad ?? "",
    addressSubdistrict: tenant.addressSubdistrict ?? "",
    addressDistrict: tenant.addressDistrict ?? "",
    addressProvince: tenant.addressProvince ?? "",
    addressPostalCode: tenant.addressPostalCode ?? "",
    addressCountry: tenant.addressCountry ?? "",
    emergencyContactName: tenant.emergencyContactName ?? "",
    emergencyContactRelation: tenant.emergencyContactRelation ?? "",
    emergencyContactPhone: tenant.emergencyContactPhone ?? "",
    building: tenant.building ?? "",
    roomNumber: tenant.roomNumber ?? "",
    moveInDate: tenant.moveInDate ?? "",
    rentalDuration: tenant.rentalDuration ?? "",
    smoking: tenant.smoking ?? false,
    coResidentFirstName: tenant.coResidentFirstName ?? "",
    coResidentLastName: tenant.coResidentLastName ?? "",
    paymentDepositAmount: tenant.paymentDepositAmount ?? "",
    paymentAdvanceAmount: tenant.paymentAdvanceAmount ?? "",
    paymentRentAmount: tenant.paymentRentAmount ?? "",
    paymentOtherAmount: tenant.paymentOtherAmount ?? "",
  });

  const set = (k: keyof typeof form, v: string | boolean) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const ff = (label: string, k: keyof typeof form, extra?: { type?: string; placeholder?: string }) => (
    <FormField
      label={label}
      type={extra?.type}
      placeholder={extra?.placeholder}
      value={form[k] as string}
      onChange={(v) => set(k, v)}
    />
  );

  const handleSave = async () => {
    setError("");
    try {
      const body = {
        ...form,
        lineId: form.lineId || null,
        whatsapp: form.whatsapp || null,
        addressMoo: form.addressMoo || null,
        addressSoi: form.addressSoi || null,
        addressRoad: form.addressRoad || null,
        addressSubdistrict: form.addressSubdistrict || null,
        addressPostalCode: form.addressPostalCode || null,
        coResidentFirstName: form.coResidentFirstName || null,
        coResidentLastName: form.coResidentLastName || null,
        paymentDepositAmount: form.paymentDepositAmount || null,
        paymentAdvanceAmount: form.paymentAdvanceAmount || null,
        paymentRentAmount: form.paymentRentAmount || null,
        paymentOtherAmount: form.paymentOtherAmount || null,
      };
      const updated = await updateTenant.mutateAsync({ id: tenant.id, data: body });
      qc.invalidateQueries({ queryKey: getListTenantsQueryKey() });
      onSaved(updated as unknown as Tenant);
    } catch {
      setError("เกิดข้อผิดพลาด กรุณาลองอีกครั้ง");
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>แก้ไขข้อมูลผู้เช่า</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-1 text-sm">
          {/* ข้อมูลส่วนตัว */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ข้อมูลส่วนตัว</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("คำนำหน้า", "prefix", { placeholder: "นาย / นาง / นางสาว" })}
              {ff("ชื่อ", "firstName")}
              {ff("นามสกุล", "lastName")}
              {ff("เลขบัตรประชาชน", "idCardNumber")}
              {ff("วันเกิด", "birthDate", { type: "date" })}
              {ff("สัญชาติ", "nationality")}
              {ff("ชื่อผู้อยู่ร่วม (ถ้ามี)", "coResidentFirstName")}
              {ff("นามสกุลผู้อยู่ร่วม", "coResidentLastName")}
            </div>
          </div>
          {/* ติดต่อ */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ข้อมูลการติดต่อ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("เบอร์โทรศัพท์", "phone", { type: "tel" })}
              {ff("อีเมล", "email", { type: "email" })}
              {ff("LINE ID", "lineId")}
              {ff("WhatsApp", "whatsapp")}
            </div>
          </div>
          {/* ที่อยู่ */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ที่อยู่</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("บ้านเลขที่", "addressHouseNumber")}
              {ff("หมู่", "addressMoo")}
              {ff("ซอย", "addressSoi")}
              {ff("ถนน", "addressRoad")}
              {ff("ตำบล/แขวง", "addressSubdistrict")}
              {ff("อำเภอ/เขต", "addressDistrict")}
              {ff("จังหวัด", "addressProvince")}
              {ff("รหัสไปรษณีย์", "addressPostalCode")}
              <div className="sm:col-span-2">
                {ff("ประเทศ", "addressCountry")}
              </div>
            </div>
          </div>
          {/* ผู้ติดต่อฉุกเฉิน */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ผู้ติดต่อฉุกเฉิน</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("ชื่อ-นามสกุล", "emergencyContactName")}
              {ff("ความสัมพันธ์", "emergencyContactRelation")}
              {ff("เบอร์โทรศัพท์", "emergencyContactPhone", { type: "tel" })}
            </div>
          </div>
          {/* ข้อมูลการเช่า */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ข้อมูลการเช่า</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("อาคาร", "building", { placeholder: "เช่น ตึก A" })}
              {ff("เลขห้อง", "roomNumber")}
              {ff("วันที่เข้าอยู่", "moveInDate", { type: "date" })}
              {ff("ระยะเวลาเช่า", "rentalDuration")}
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="edit-smoking"
                  checked={form.smoking}
                  onChange={(e) => set("smoking", e.target.checked)}
                  className="w-4 h-4"
                />
                <label htmlFor="edit-smoking" className="text-sm cursor-pointer">สูบบุหรี่</label>
              </div>
            </div>
          </div>
          {/* ยอดชำระเงิน */}
          <div>
            <p className="font-semibold border-b border-border pb-1 mb-3">ยอดชำระเงิน</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ff("ค่าประกัน (บาท)", "paymentDepositAmount", { type: "number", placeholder: "0" })}
              {ff("ค่าล่วงหน้า (บาท)", "paymentAdvanceAmount", { type: "number", placeholder: "0" })}
              {ff("ค่าเช่า (บาท)", "paymentRentAmount", { type: "number", placeholder: "0" })}
              {ff("ค่าอื่นๆ (บาท)", "paymentOtherAmount", { type: "number", placeholder: "0" })}
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={handleSave} disabled={updateTenant.isPending} data-testid="button-save-tenant">
              {updateTenant.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              บันทึก
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeleteTenantConfirm({ tenant, onClose, onDeleted }: {
  tenant: Tenant;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const deleteTenantMutation = useDeleteTenant();

  const handle = async () => {
    await deleteTenantMutation.mutateAsync({ id: tenant.id });
    qc.invalidateQueries({ queryKey: getListTenantsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetTenantStatsQueryKey() });
    onDeleted();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ลบข้อมูลผู้เช่า?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ต้องการลบข้อมูลของ <strong>{tenant.prefix}{tenant.firstName} {tenant.lastName}</strong> ออกจากระบบหรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button
            variant="destructive"
            onClick={handle}
            disabled={deleteTenantMutation.isPending}
            data-testid="button-confirm-delete-tenant"
          >
            {deleteTenantMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "ยืนยันลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AdminDashboard({ logout }: { logout: () => void }) {
  const [tab, setTab] = useState<"tenants" | "residents" | "rooms" | "employees" | "settings" | "rent-payments" | "email-reminders" | "income-expense" | "operating-expenses" | "profit-loss" | "security-deposit">("tenants");

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [tenantToEdit, setTenantToEdit] = useState<Tenant | null>(null);
  const [tenantToDelete, setTenantToDelete] = useState<Tenant | null>(null);
  const queryClient = useQueryClient();

  const params = {
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    page,
    limit: 20,
  };

  const { data, isLoading } = useListTenants(params, {
    query: { queryKey: getListTenantsQueryKey(params) },
  });

  const { data: stats } = useGetTenantStats({
    query: { queryKey: getGetTenantStatsQueryKey() },
  });

  const updateStatus = useUpdateTenantStatus();

  const handleStatusUpdate = (id: number, status: string) => {
    updateStatus.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTenantsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTenantStatsQueryKey() });
          if (selectedTenant?.id === id) {
            setSelectedTenant((prev) => prev ? { ...prev, paymentStatus: status } : null);
          }
        },
      },
    );
  };

  const tenants = data?.tenants ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  const STAT_CARDS = [
    { label: "ทั้งหมด", value: stats?.total ?? 0, color: "bg-blue-50 border-blue-200 text-blue-700" },
    { label: "รอดำเนินการ", value: stats?.pending ?? 0, color: "bg-yellow-50 border-yellow-200 text-yellow-700" },
    { label: "ยืนยันแล้ว", value: stats?.confirmed ?? 0, color: "bg-green-50 border-green-200 text-green-700" },
    { label: "ปฏิเสธ", value: stats?.rejected ?? 0, color: "bg-red-50 border-red-200 text-red-700" },
    { label: "วันนี้", value: stats?.todayRegistrations ?? 0, color: "bg-purple-50 border-purple-200 text-purple-700" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-primary text-primary-foreground py-3 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold leading-tight" data-testid="admin-title">ระบบหลังบ้าน</h1>
            <p className="text-primary-foreground/70 text-[11px] leading-tight">Admin · Sirirak Apartment Songkhla</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link href="/">
              <Button variant="outline" size="sm" className="bg-white/10 border-white/30 hover:bg-white/20 text-primary-foreground h-8 px-2.5 text-xs">
                <ArrowLeft className="w-3.5 h-3.5 sm:mr-1" />
                <span className="hidden sm:inline">หน้าลงทะเบียน</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/30 hover:bg-white/20 text-primary-foreground h-8 px-2.5 text-xs"
              onClick={() => { logout(); }}
              data-testid="button-logout"
            >
              <LogOut className="w-3.5 h-3.5 sm:mr-1" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-4 space-y-5">
        {/* Tabs — scrollable on mobile */}
        <div className="-mx-4 px-4 overflow-x-auto border-b border-border pb-0">
          <div className="flex gap-1 min-w-max pb-0">
            {(
              [
                { key: "tenants", icon: <Users className="w-4 h-4" />, label: "ผู้เช่า" },
                { key: "residents", icon: <UserCog className="w-4 h-4" />, label: "ผู้พักอาศัย" },
                { key: "rooms", icon: <BedDouble className="w-4 h-4" />, label: "ห้องพัก" },
                { key: "employees", icon: <Briefcase className="w-4 h-4" />, label: "พนักงาน" },
                { key: "rent-payments", icon: <span className="text-sm">💰</span>, label: "ลูกค้าเก่าโอนค่าเช่า" },
                { key: "email-reminders", icon: <span className="text-sm">📧</span>, label: "อีเมลเตือนชำระค่าเช่า" },
                { key: "income-expense", icon: <span className="text-sm">📊</span>, label: "รายรับรายจ่าย" },
                { key: "operating-expenses", icon: <span className="text-sm">💸</span>, label: "ค่าใช้จ่ายกิจการ" },
                { key: "profit-loss", icon: <span className="text-sm">📈</span>, label: "สรุปกำไร-ขาดทุน" },
                { key: "security-deposit", icon: <span className="text-sm">🔒</span>, label: "ตู้เก็บเงินประกัน" },
                { key: "settings", icon: <Settings className="w-4 h-4" />, label: "ตั้งค่า" },
              ] as const
            ).map(({ key, icon, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={[
                  "flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px rounded-t-md",
                  tab === key
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted",
                ].join(" ")}
                data-testid={`tab-${key}`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === "residents" ? (
          <AdminResidentsSection />
        ) : tab === "settings" ? (
          <AdminSettingsSection />
        ) : tab === "rooms" ? (
          <AdminRoomsSection />
        ) : tab === "employees" ? (
          <AdminEmployeesSection />
        ) : tab === "rent-payments" ? (
          <AdminRentPaymentsSection />
        ) : tab === "email-reminders" ? (
          <AdminEmailRemindersSection />
        ) : tab === "income-expense" ? (
          <IEErrorBoundary><AdminIncomeExpenseSection /></IEErrorBoundary>
        ) : tab === "operating-expenses" ? (
          <AdminOperatingExpensesSection />
        ) : tab === "profit-loss" ? (
          <AdminProfitLossSection />
        ) : tab === "security-deposit" ? (
          <AdminSecurityDepositSection />
        ) : (
          <>
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {STAT_CARDS.map((s) => (
            <div key={s.label} className={`rounded-lg border p-4 ${s.color}`} data-testid={`stat-${s.label}`}>
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs font-medium mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="ค้นหาชื่อ, เบอร์โทร, อีเมล, ห้อง..."
              className="pl-9"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              data-testid="input-search"
            />
          </div>
          <Select
            value={statusFilter}
            onValueChange={(v) => { setStatusFilter(v); setPage(1); }}
          >
            <SelectTrigger className="w-full sm:w-44" data-testid="select-status-filter">
              <SelectValue placeholder="กรองสถานะ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ทุกสถานะ</SelectItem>
              <SelectItem value="pending">รอดำเนินการ</SelectItem>
              <SelectItem value="confirmed">ยืนยันแล้ว</SelectItem>
              <SelectItem value="rejected">ปฏิเสธ</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">วันที่ลงทะเบียน</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">ชื่อผู้เช่า</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">เบอร์โทรศัพท์</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">ห้อง</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">วันที่เข้าอยู่</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">สถานะ</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td colSpan={7} className="px-4 py-3">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))
                ) : tenants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      ไม่พบข้อมูลผู้เช่า
                    </td>
                  </tr>
                ) : (
                  tenants.map((tenant) => (
                    <tr
                      key={tenant.id}
                      className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer"
                      data-testid={`row-tenant-${tenant.id}`}
                      onClick={() => setSelectedTenant(tenant as unknown as Tenant)}
                    >
                      <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap hidden sm:table-cell">
                        {new Date(tenant.createdAt).toLocaleDateString("th-TH")}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        <div>{tenant.prefix}{tenant.firstName} {tenant.lastName}</div>
                        <div className="text-xs text-muted-foreground sm:hidden">{tenant.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                        {tenant.phone}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                        {tenant.building} / {tenant.roomNumber}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell whitespace-nowrap">
                        {tenant.moveInDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={tenant.paymentStatus} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 shrink-0"
                            title="ดูข้อมูล"
                            onClick={() => setSelectedTenant(tenant as unknown as Tenant)}
                            data-testid={`button-view-${tenant.id}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-8 w-8 shrink-0 text-blue-600 border-blue-200 hover:bg-blue-50"
                            title="แก้ไข"
                            onClick={() => setTenantToEdit(tenant as unknown as Tenant)}
                            data-testid={`button-edit-${tenant.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          {tenant.paymentStatus !== "confirmed" && (
                            <Button
                              size="icon"
                              className="h-8 w-8 shrink-0 bg-green-600 hover:bg-green-700 text-white"
                              title="ยืนยัน"
                              onClick={() => handleStatusUpdate(tenant.id, "confirmed")}
                              disabled={updateStatus.isPending}
                              data-testid={`button-confirm-${tenant.id}`}
                            >
                              <CheckCircle className="w-4 h-4" />
                            </Button>
                          )}
                          {tenant.paymentStatus !== "rejected" && (
                            <Button
                              size="icon"
                              variant="destructive"
                              className="h-8 w-8 shrink-0"
                              title="ปฏิเสธ"
                              onClick={() => handleStatusUpdate(tenant.id, "rejected")}
                              disabled={updateStatus.isPending}
                              data-testid={`button-reject-${tenant.id}`}
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            title="ลบ"
                            onClick={() => setTenantToDelete(tenant as unknown as Tenant)}
                            data-testid={`button-delete-${tenant.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                แสดง {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} จาก {total} รายการ
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  data-testid="button-prev-page"
                >
                  ก่อนหน้า
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  data-testid="button-next-page"
                >
                  ถัดไป
                </Button>
              </div>
            </div>
          )}
        </div>
          </>
        )}
      </main>

      <TenantDetailModal tenant={selectedTenant} onClose={() => setSelectedTenant(null)} />
      {tenantToEdit && (
        <EditTenantDialog
          tenant={tenantToEdit}
          onClose={() => setTenantToEdit(null)}
          onSaved={(updated) => {
            setTenantToEdit(null);
            if (selectedTenant?.id === updated.id) setSelectedTenant(updated);
          }}
        />
      )}
      {tenantToDelete && (
        <DeleteTenantConfirm
          tenant={tenantToDelete}
          onClose={() => setTenantToDelete(null)}
          onDeleted={() => setTenantToDelete(null)}
        />
      )}
    </div>
  );
}

export default function Admin() {
  const { isAdmin, isLoading: authLoading, refetch: refetchAuth, logout } = useAdminAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Skeleton className="h-10 w-48" />
      </div>
    );
  }

  if (!isAdmin) {
    return <AdminLogin onSuccess={refetchAuth} />;
  }

  return <AdminDashboard logout={logout} />;
}
