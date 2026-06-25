import { useState } from "react";
import {
  useListEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeleteEmployee,
  useSendEmployeeWelcomeEmailById,
  getListEmployeesQueryKey,
  useListPartners,
  useCreatePartner,
  useUpdatePartner,
  useDeletePartner,
  getListPartnersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileUpload } from "@/components/file-upload";
import { Plus, Eye, Pencil, Trash2, Loader2, UserRound } from "lucide-react";
import { useAdminAuth, type ManagerInfo } from "@/hooks/use-admin-auth";

type Employee = {
  id: number;
  fullName: string;
  nickname: string;
  idCardNumber?: string | null;
  position: string;
  startDate?: string | null;
  endDate?: string | null;
  phone: string;
  lineId?: string | null;
  email?: string | null;
  buildingA: boolean;
  buildingB: boolean;
  salaryA?: number | null;
  salaryB?: number | null;
  payDayA?: number | null;
  payDayB?: number | null;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  paymentChannel?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  trueMoneyNumber?: string | null;
  isManager: boolean;
  hasLoginPassword?: boolean;
  createdAt: string;
};

type Partner = {
  id: number;
  fullName: string;
  nickname: string;
  idCardNumber?: string | null;
  position: string;
  startDate?: string | null;
  endDate?: string | null;
  phone: string;
  lineId?: string | null;
  email?: string | null;
  buildingA: boolean;
  buildingB: boolean;
  salaryA?: number | null;
  salaryB?: number | null;
  payDayA?: number | null;
  payDayB?: number | null;
  idCardImagePath?: string | null;
  houseRegistrationImagePath?: string | null;
  paymentChannel?: string | null;
  bankName?: string | null;
  bankAccount?: string | null;
  trueMoneyNumber?: string | null;
  createdAt: string;
};

type FormData = {
  fullName: string;
  nickname: string;
  idCardNumber: string;
  position: string;
  startDate: string;
  endDate: string;
  phone: string;
  lineId: string;
  email: string;
  buildingA: boolean;
  buildingB: boolean;
  salaryA: string;
  salaryB: string;
  payDayA: string;
  payDayB: string;
  idCardImagePath: string | null;
  houseRegistrationImagePath: string | null;
  paymentChannel: string;
  bankName: string;
  bankAccount: string;
  trueMoneyNumber: string;
  loginPassword: string;
};

const emptyForm: FormData = {
  fullName: "",
  nickname: "",
  idCardNumber: "",
  position: "",
  startDate: "",
  endDate: "",
  phone: "",
  lineId: "",
  email: "",
  buildingA: false,
  buildingB: false,
  salaryA: "",
  salaryB: "",
  payDayA: "",
  payDayB: "",
  idCardImagePath: null,
  houseRegistrationImagePath: null,
  paymentChannel: "",
  bankName: "",
  bankAccount: "",
  trueMoneyNumber: "",
  loginPassword: "",
};

function toForm(e: Employee): FormData {
  return {
    fullName: e.fullName,
    nickname: e.nickname,
    idCardNumber: e.idCardNumber ?? "",
    position: e.position,
    startDate: e.startDate ?? "",
    endDate: e.endDate ?? "",
    phone: e.phone,
    lineId: e.lineId ?? "",
    email: e.email ?? "",
    buildingA: e.buildingA,
    buildingB: e.buildingB,
    salaryA: e.salaryA != null ? String(e.salaryA) : "",
    salaryB: e.salaryB != null ? String(e.salaryB) : "",
    payDayA: e.payDayA != null ? String(e.payDayA) : "",
    payDayB: e.payDayB != null ? String(e.payDayB) : "",
    idCardImagePath: e.idCardImagePath ?? null,
    houseRegistrationImagePath: e.houseRegistrationImagePath ?? null,
    paymentChannel: e.paymentChannel ?? "",
    bankName: e.bankName ?? "",
    bankAccount: e.bankAccount ?? "",
    trueMoneyNumber: e.trueMoneyNumber ?? "",
    loginPassword: "",
  };
}

function toPartnerForm(p: Partner): FormData {
  return {
    fullName: p.fullName,
    nickname: p.nickname,
    idCardNumber: p.idCardNumber ?? "",
    position: p.position,
    startDate: p.startDate ?? "",
    endDate: p.endDate ?? "",
    phone: p.phone,
    lineId: p.lineId ?? "",
    email: p.email ?? "",
    buildingA: p.buildingA,
    buildingB: p.buildingB,
    salaryA: p.salaryA != null ? String(p.salaryA) : "",
    salaryB: p.salaryB != null ? String(p.salaryB) : "",
    payDayA: p.payDayA != null ? String(p.payDayA) : "",
    payDayB: p.payDayB != null ? String(p.payDayB) : "",
    idCardImagePath: p.idCardImagePath ?? null,
    houseRegistrationImagePath: p.houseRegistrationImagePath ?? null,
    paymentChannel: p.paymentChannel ?? "",
    bankName: p.bankName ?? "",
    bankAccount: p.bankAccount ?? "",
    trueMoneyNumber: p.trueMoneyNumber ?? "",
    loginPassword: "",
  };
}

function netIncome(f: FormData): number {
  const a = f.buildingA && f.salaryA ? Number(f.salaryA) : 0;
  const b = f.buildingB && f.salaryB ? Number(f.salaryB) : 0;
  return a + b;
}

function FieldInput({
  label, value, onChange, type = "text", placeholder = "",
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-sm">{label}</Label>
      <Input type={type} placeholder={placeholder} value={value} onChange={onChange} />
    </div>
  );
}

function DocLink({ label, path }: { label: string; path?: string | null }) {
  if (!path) return null;
  return (
    <a
      href={`/api/storage${path}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs text-primary underline hover:text-primary/80"
    >
      {label}
    </a>
  );
}

/* ── Employee Form Dialog ─────────────────────────────────── */
function EmployeeFormDialog({
  open,
  onClose,
  initial,
  editId,
  isManager = false,
}: {
  open: boolean;
  onClose: () => void;
  initial?: FormData;
  editId?: number;
  isManager?: boolean;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormData>(initial ?? emptyForm);
  const [error, setError] = useState("");
  const create = useCreateEmployee();
  const update = useUpdateEmployee();

  const isPending = create.isPending || update.isPending;

  function set<K extends keyof FormData>(k: K, v: FormData[K]) {
    setForm((prev) => ({ ...prev, [k]: v }));
  }

  async function handleSubmit() {
    if (!form.fullName.trim()) { setError("กรุณากรอกชื่อและนามสกุล"); return; }
    if (!form.nickname.trim()) { setError("กรุณากรอกชื่อเล่น"); return; }
    if (!form.position.trim()) { setError("กรุณากรอกตำแหน่ง"); return; }
    if (!form.phone.trim()) { setError("กรุณากรอกเบอร์โทรศัพท์"); return; }
    if (isManager && !form.paymentChannel) { setError("กรุณาระบุช่องทางการโอนเงิน"); return; }
    if (isManager && form.paymentChannel === "bank" && !form.bankName.trim()) { setError("กรุณาระบุชื่อธนาคาร"); return; }
    if (isManager && form.paymentChannel === "bank" && !form.bankAccount.trim()) { setError("กรุณาระบุเลขบัญชีธนาคาร"); return; }
    setError("");
    const body = {
      fullName: form.fullName,
      nickname: form.nickname,
      idCardNumber: form.idCardNumber || null,
      position: form.position,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      phone: form.phone,
      lineId: form.lineId || null,
      email: form.email || null,
      buildingA: form.buildingA,
      buildingB: form.buildingB,
      salaryA: form.buildingA && form.salaryA ? Number(form.salaryA) : null,
      salaryB: form.buildingB && form.salaryB ? Number(form.salaryB) : null,
      payDayA: form.buildingA && form.payDayA ? Number(form.payDayA) : null,
      payDayB: form.buildingB && form.payDayB ? Number(form.payDayB) : null,
      idCardImagePath: form.idCardImagePath || null,
      houseRegistrationImagePath: form.houseRegistrationImagePath || null,
      paymentChannel: form.paymentChannel || null,
      bankName: form.paymentChannel === "bank" ? (form.bankName || null) : null,
      bankAccount: form.paymentChannel === "bank" ? (form.bankAccount || null) : null,
      trueMoneyNumber: form.paymentChannel === "truemoney" ? (form.trueMoneyNumber || null) : null,
      loginPassword: isManager ? (form.loginPassword || null) : null,
    };
    try {
      if (editId != null) {
        await update.mutateAsync({ id: editId, data: { ...body, isManager } });
      } else {
        await create.mutateAsync({ data: { ...body, isManager } });
      }
      qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
      onClose();
    } catch {
      setError("เกิดข้อผิดพลาด กรุณาลองอีกครั้ง");
    }
  }

  const net = netIncome(form);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isManager
              ? (editId != null ? "แก้ไขข้อมูลผู้บริหาร" : "เพิ่มผู้บริหารใหม่")
              : (editId != null ? "แก้ไขข้อมูลพนักงาน" : "เพิ่มพนักงานใหม่")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* ข้อมูลทั่วไป */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldInput label="ชื่อและนามสกุล *" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="ชื่อจริง นามสกุล" />
            <FieldInput label="ชื่อเล่น *" value={form.nickname} onChange={(e) => set("nickname", e.target.value)} placeholder="ชื่อเล่น" />
            <FieldInput label="เลขบัตรประชาชน" value={form.idCardNumber} onChange={(e) => set("idCardNumber", e.target.value)} placeholder="1-XXXX-XXXXX-XX-X" />
            <FieldInput label="ตำแหน่ง *" value={form.position} onChange={(e) => set("position", e.target.value)} placeholder="เช่น แม่บ้าน, รปภ." />
            <FieldInput label="วันเริ่มงาน" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} type="date" />
            <FieldInput label="วันสิ้นสุด" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} type="date" />
            <FieldInput label="เบอร์โทรศัพท์ *" value={form.phone} onChange={(e) => set("phone", e.target.value)} type="tel" placeholder="08X-XXXXXXX" />
            <FieldInput label="ID LINE" value={form.lineId} onChange={(e) => set("lineId", e.target.value)} placeholder="LINE ID" />
            <div className="sm:col-span-2">
              <FieldInput label="Email" value={form.email} onChange={(e) => set("email", e.target.value)} type="email" placeholder="example@email.com" />
            </div>
          </div>

          {/* ทำงานในตึก / ผู้บริหารตึก */}
          <div className="space-y-2 rounded-lg border border-border p-3">
            <p className="text-sm font-semibold">{isManager ? "ผู้บริหารตึกใด" : "ทำงานในตึก"}</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.buildingA}
                  onChange={(e) => set("buildingA", e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                <span className="text-sm font-medium text-red-700">ตึก A</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.buildingB}
                  onChange={(e) => set("buildingB", e.target.checked)}
                  className="w-4 h-4 accent-green-600"
                />
                <span className="text-sm font-medium text-green-700">ตึก B</span>
              </label>
            </div>

            {(form.buildingA || form.buildingB) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {form.buildingA && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-sm text-red-700">เงินเดือน ตึก A (บาท)</Label>
                      <Input type="number" min="0" placeholder="0" value={form.salaryA} onChange={(e) => set("salaryA", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-red-700">จ่ายทุกวันที่ (ตึก A)</Label>
                      <Input type="number" min="1" max="31" placeholder="เช่น 5" value={form.payDayA} onChange={(e) => set("payDayA", e.target.value)} />
                    </div>
                  </>
                )}
                {form.buildingB && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-sm text-green-700">เงินเดือน ตึก B (บาท)</Label>
                      <Input type="number" min="0" placeholder="0" value={form.salaryB} onChange={(e) => set("salaryB", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-green-700">จ่ายทุกวันที่ (ตึก B)</Label>
                      <Input type="number" min="1" max="31" placeholder="เช่น 5" value={form.payDayB} onChange={(e) => set("payDayB", e.target.value)} />
                    </div>
                  </>
                )}
              </div>
            )}

            {net > 0 && (
              <div className="mt-2 rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800 font-semibold">
                รายได้สุทธิต่อคน: {net.toLocaleString("th-TH")} บาท
              </div>
            )}
          </div>

          {/* ช่องทางโอนเงิน */}
          <div className="space-y-3 rounded-lg border border-border p-3">
            <p className="text-sm font-semibold">โอนผ่านช่องทางใด</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentChannel"
                  value="bank"
                  checked={form.paymentChannel === "bank"}
                  onChange={() => set("paymentChannel", "bank")}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm">บัญชีธนาคาร</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="paymentChannel"
                  value="truemoney"
                  checked={form.paymentChannel === "truemoney"}
                  onChange={() => set("paymentChannel", "truemoney")}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm">TrueMoney</span>
              </label>
              {form.paymentChannel && (
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline"
                  onClick={() => { set("paymentChannel", ""); set("bankName", ""); set("bankAccount", ""); set("trueMoneyNumber", ""); }}
                >
                  ล้าง
                </button>
              )}
            </div>

            {form.paymentChannel === "bank" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-sm">บัญชีธนาคารใด</Label>
                  <Input placeholder="เช่น กสิกรไทย, ไทยพาณิชย์" value={form.bankName} onChange={(e) => set("bankName", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm">เลขบัญชีธนาคาร</Label>
                  <Input placeholder="XXX-X-XXXXX-X" value={form.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} />
                </div>
              </div>
            )}

            {form.paymentChannel === "truemoney" && (
              <div className="space-y-1 pt-1">
                <Label className="text-sm">เลข TrueMoney</Label>
                <Input placeholder="08X-XXXXXXX" value={form.trueMoneyNumber} onChange={(e) => set("trueMoneyNumber", e.target.value)} />
              </div>
            )}
          </div>

          {/* รหัสเข้าระบบ (เฉพาะผู้บริหาร) */}
          {isManager && (
            <div className="space-y-3 p-3 rounded-lg bg-yellow-50 border border-yellow-200">
              <p className="text-sm font-semibold text-yellow-800">ข้อมูลการเข้าระบบ</p>
              <FieldInput
                label="รหัสเพื่อเข้าระบบหลังบ้าน"
                value={form.loginPassword}
                onChange={(e) => set("loginPassword", e.target.value)}
                placeholder="ตั้งรหัสผ่านสำหรับผู้บริหาร"
              />
            </div>
          )}

          {/* เอกสาร */}
          <div className="space-y-3">
            <p className="text-sm font-semibold">เอกสารแนบ</p>
            <div className="space-y-1">
              <Label className="text-sm">ภาพถ่ายบัตรประชาชน</Label>
              <FileUpload
                label="อัปโหลดบัตรประชาชน"
                value={form.idCardImagePath}
                onUploadSuccess={(p) => set("idCardImagePath", p)}
                onRemove={() => set("idCardImagePath", null)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-sm">สำเนาทะเบียนบ้าน</Label>
              <FileUpload
                label="อัปโหลดทะเบียนบ้าน"
                value={form.houseRegistrationImagePath}
                onUploadSuccess={(p) => set("houseRegistrationImagePath", p)}
                onRemove={() => set("houseRegistrationImagePath", null)}
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={isPending}>ยกเลิก</Button>
            <Button onClick={handleSubmit} disabled={isPending}>
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              ยืนยันข้อมูล
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Employee Detail Dialog ───────────────────────────────── */
function EmployeeDetailDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const buildings = [employee.buildingA && "ตึก A", employee.buildingB && "ตึก B"].filter(Boolean).join(", ");
  const net = (employee.buildingA ? (employee.salaryA ?? 0) : 0) + (employee.buildingB ? (employee.salaryB ?? 0) : 0);
  const sendEmail = useSendEmployeeWelcomeEmailById();
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  function handleSendWelcome() {
    setEmailMsg(null);
    sendEmail.mutate(
      { id: employee.id },
      {
        onSuccess: (data) => setEmailMsg(data.message ?? "ส่งอีเมลเรียบร้อยแล้ว"),
        onError: () => setEmailMsg("ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่"),
      }
    );
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{employee.isManager ? "ข้อมูลผู้บริหาร" : "ข้อมูลพนักงาน"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-y-2 gap-x-4">
            <Kv k="ชื่อ-นามสกุล" v={employee.fullName} />
            <Kv k="ชื่อเล่น" v={employee.nickname} />
            <Kv k="ตำแหน่ง" v={employee.position} />
            <Kv k="เบอร์โทร" v={employee.phone} />
            <Kv k="เลขบัตรประชาชน" v={employee.idCardNumber} />
            <Kv k="ID LINE" v={employee.lineId} />
            <Kv k="Email" v={employee.email} />
            <Kv k={employee.isManager ? "ดูแลตึก" : "ทำงานในตึก"} v={buildings || "-"} />
            <Kv k="วันเริ่มงาน" v={employee.startDate} />
            <Kv k="วันสิ้นสุด" v={employee.endDate} />
            {employee.buildingA && <Kv k="เงินเดือน ตึก A" v={employee.salaryA != null ? `${employee.salaryA.toLocaleString("th-TH")} บาท` : undefined} />}
            {employee.buildingA && <Kv k="จ่ายทุกวันที่ (ตึก A)" v={employee.payDayA != null ? String(employee.payDayA) : undefined} />}
            {employee.buildingB && <Kv k="เงินเดือน ตึก B" v={employee.salaryB != null ? `${employee.salaryB.toLocaleString("th-TH")} บาท` : undefined} />}
            {employee.buildingB && <Kv k="จ่ายทุกวันที่ (ตึก B)" v={employee.payDayB != null ? String(employee.payDayB) : undefined} />}
          </div>
          {net > 0 && (
            <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-semibold text-blue-800">
              รายได้สุทธิต่อคน: {net.toLocaleString("th-TH")} บาท
            </div>
          )}
          {employee.paymentChannel && (
            <div className="rounded-md border border-border p-3 space-y-1">
              <p className="text-xs text-muted-foreground font-medium">ช่องทางรับเงินเดือน</p>
              {employee.paymentChannel === "bank" && (
                <>
                  <p className="text-sm font-medium">บัญชีธนาคาร: {employee.bankName || "-"}</p>
                  <p className="text-sm font-medium">เลขบัญชี: {employee.bankAccount || "-"}</p>
                </>
              )}
              {employee.paymentChannel === "truemoney" && (
                <p className="text-sm font-medium">TrueMoney: {employee.trueMoneyNumber || "-"}</p>
              )}
            </div>
          )}
          {employee.isManager && (
            <div className="rounded-md bg-yellow-50 border border-yellow-200 p-3 space-y-1">
              <p className="text-xs text-yellow-700 font-medium">ข้อมูลการเข้าระบบ</p>
              <p className="text-sm font-medium">
                รหัสเข้าระบบหลังบ้าน:{" "}
                {employee.hasLoginPassword
                  ? <span className="text-green-700">ตั้งค่าแล้ว (ไม่แสดงเพื่อความปลอดภัย)</span>
                  : <span className="text-muted-foreground">ยังไม่ได้ตั้ง</span>}
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            <DocLink label="บัตรประชาชน" path={employee.idCardImagePath} />
            <DocLink label="ทะเบียนบ้าน" path={employee.houseRegistrationImagePath} />
          </div>
          {employee.email && (
            <div className="pt-1 space-y-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-blue-600 border-blue-200 hover:bg-blue-50"
                onClick={handleSendWelcome}
                disabled={sendEmail.isPending}
              >
                {sendEmail.isPending ? "กำลังส่ง..." : "📧 ส่งอีเมลต้อนรับ"}
              </Button>
              {emailMsg && (
                <p className={`text-xs text-center ${emailMsg.includes("ไม่สำเร็จ") ? "text-destructive" : "text-green-600"}`}>
                  {emailMsg}
                </p>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">วันที่เพิ่ม: {new Date(employee.createdAt).toLocaleString("th-TH")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Kv({ k, v }: { k: string; v?: string | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{k}</p>
      <p className="font-medium">{v || "-"}</p>
    </div>
  );
}

/* ── Delete Confirm ───────────────────────────────────────── */
function DeleteEmployeeConfirm({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useDeleteEmployee();

  async function handle() {
    await del.mutateAsync({ id: employee.id });
    qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
    onClose();
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ลบข้อมูลพนักงาน?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ต้องการลบข้อมูลของ <strong>{employee.fullName}</strong> ออกจากระบบหรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={handle} disabled={del.isPending}>
            {del.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "ยืนยันลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Partner Form Dialog ──────────────────────────────────── */
function PartnerFormDialog({
  open,
  onClose,
  initial,
  editId,
}: {
  open: boolean;
  onClose: () => void;
  initial?: FormData;
  editId?: number;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormData>(initial ?? emptyForm);
  const [error, setError] = useState("");
  const create = useCreatePartner();
  const update = useUpdatePartner();

  const isPending = create.isPending || update.isPending;

  function set<K extends keyof FormData>(k: K, v: FormData[K]) {
    setForm((prev) => ({ ...prev, [k]: v }));
  }

  async function handleSubmit() {
    if (!form.fullName.trim()) { setError("กรุณากรอกชื่อและนามสกุล"); return; }
    if (!form.nickname.trim()) { setError("กรุณากรอกชื่อเล่น"); return; }
    if (!form.position.trim()) { setError("กรุณากรอกประเภทธุรกิจ"); return; }
    if (!form.phone.trim()) { setError("กรุณากรอกเบอร์โทรศัพท์"); return; }
    setError("");
    const body = {
      fullName: form.fullName,
      nickname: form.nickname,
      idCardNumber: form.idCardNumber || null,
      position: form.position,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      phone: form.phone,
      lineId: form.lineId || null,
      email: form.email || null,
      buildingA: form.buildingA,
      buildingB: form.buildingB,
      salaryA: form.buildingA && form.salaryA ? Number(form.salaryA) : null,
      salaryB: form.buildingB && form.salaryB ? Number(form.salaryB) : null,
      payDayA: form.buildingA && form.payDayA ? Number(form.payDayA) : null,
      payDayB: form.buildingB && form.payDayB ? Number(form.payDayB) : null,
      idCardImagePath: form.idCardImagePath || null,
      houseRegistrationImagePath: form.houseRegistrationImagePath || null,
      paymentChannel: form.paymentChannel || null,
      bankName: form.paymentChannel === "bank" ? (form.bankName || null) : null,
      bankAccount: form.paymentChannel === "bank" ? (form.bankAccount || null) : null,
      trueMoneyNumber: form.paymentChannel === "truemoney" ? (form.trueMoneyNumber || null) : null,
    };
    try {
      if (editId != null) {
        await update.mutateAsync({ id: editId, data: body });
      } else {
        await create.mutateAsync({ data: body });
      }
      qc.invalidateQueries({ queryKey: getListPartnersQueryKey() });
      onClose();
    } catch {
      setError("เกิดข้อผิดพลาด กรุณาลองอีกครั้ง");
    }
  }

  const net = netIncome(form);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editId != null ? "แก้ไขข้อมูลพาร์ตเนอร์" : "เพิ่มข้อมูลพาร์ตเนอร์"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldInput label="ชื่อและนามสกุล *" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="ชื่อจริง นามสกุล" />
            <FieldInput label="ชื่อเล่น *" value={form.nickname} onChange={(e) => set("nickname", e.target.value)} placeholder="ชื่อเล่น" />
            <FieldInput label="เลขบัตรประชาชน" value={form.idCardNumber} onChange={(e) => set("idCardNumber", e.target.value)} placeholder="1-XXXX-XXXXX-XX-X" />
            <FieldInput label="ธุรกิจงานของพาร์ตเนอร์เกี่ยวกับ *" value={form.position} onChange={(e) => set("position", e.target.value)} placeholder="เช่น ซ่อมแอร์, ทำความสะอาด, รักษาความปลอดภัย" />
            <FieldInput label="วันเริ่มงาน" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} type="date" />
            <FieldInput label="วันสิ้นสุด" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} type="date" />
            <FieldInput label="เบอร์โทรศัพท์ *" value={form.phone} onChange={(e) => set("phone", e.target.value)} type="tel" placeholder="08X-XXXXXXX" />
            <FieldInput label="ID LINE" value={form.lineId} onChange={(e) => set("lineId", e.target.value)} placeholder="LINE ID" />
            <div className="sm:col-span-2">
              <FieldInput label="Email" value={form.email} onChange={(e) => set("email", e.target.value)} type="email" placeholder="example@email.com" />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-border p-3">
            <p className="text-sm font-semibold">ทำงานในตึก</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.buildingA} onChange={(e) => set("buildingA", e.target.checked)} className="w-4 h-4 accent-red-600" />
                <span className="text-sm font-medium text-red-700">ตึก A</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.buildingB} onChange={(e) => set("buildingB", e.target.checked)} className="w-4 h-4 accent-green-600" />
                <span className="text-sm font-medium text-green-700">ตึก B</span>
              </label>
            </div>

            {(form.buildingA || form.buildingB) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {form.buildingA && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-sm text-red-700">เงินเดือน ตึก A (บาท)</Label>
                      <Input type="number" min="0" placeholder="0" value={form.salaryA} onChange={(e) => set("salaryA", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-red-700">จ่ายทุกวันที่ (ตึก A)</Label>
                      <Input type="number" min="1" max="31" placeholder="เช่น 5" value={form.payDayA} onChange={(e) => set("payDayA", e.target.value)} />
                    </div>
                  </>
                )}
                {form.buildingB && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-sm text-green-700">เงินเดือน ตึก B (บาท)</Label>
                      <Input type="number" min="0" placeholder="0" value={form.salaryB} onChange={(e) => set("salaryB", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-green-700">จ่ายทุกวันที่ (ตึก B)</Label>
                      <Input type="number" min="1" max="31" placeholder="เช่น 5" value={form.payDayB} onChange={(e) => set("payDayB", e.target.value)} />
                    </div>
                  </>
                )}
              </div>
            )}

            {net > 0 && (
              <div className="mt-2 rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800 font-semibold">
                รายได้สุทธิต่อคน: {net.toLocaleString("th-TH")} บาท
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-border p-3">
            <p className="text-sm font-semibold">โอนผ่านช่องทางใด</p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="partnerPaymentChannel" value="bank" checked={form.paymentChannel === "bank"} onChange={() => set("paymentChannel", "bank")} className="w-4 h-4 accent-primary" />
                <span className="text-sm">บัญชีธนาคาร</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="partnerPaymentChannel" value="truemoney" checked={form.paymentChannel === "truemoney"} onChange={() => set("paymentChannel", "truemoney")} className="w-4 h-4 accent-primary" />
                <span className="text-sm">TrueMoney</span>
              </label>
              {form.paymentChannel && (
                <button type="button" className="text-xs text-muted-foreground underline" onClick={() => { set("paymentChannel", ""); set("bankName", ""); set("bankAccount", ""); set("trueMoneyNumber", ""); }}>
                  ล้าง
                </button>
              )}
            </div>

            {form.paymentChannel === "bank" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-sm">บัญชีธนาคารใด</Label>
                  <Input placeholder="เช่น กสิกรไทย, ไทยพาณิชย์" value={form.bankName} onChange={(e) => set("bankName", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm">เลขบัญชีธนาคาร</Label>
                  <Input placeholder="XXX-X-XXXXX-X" value={form.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} />
                </div>
              </div>
            )}

            {form.paymentChannel === "truemoney" && (
              <div className="space-y-1 pt-1">
                <Label className="text-sm">เลข TrueMoney</Label>
                <Input placeholder="08X-XXXXXXX" value={form.trueMoneyNumber} onChange={(e) => set("trueMoneyNumber", e.target.value)} />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold">เอกสารแนบ</p>
            <div className="space-y-1">
              <Label className="text-sm">ภาพถ่ายบัตรประชาชน</Label>
              <FileUpload label="อัปโหลดบัตรประชาชน" value={form.idCardImagePath} onUploadSuccess={(p) => set("idCardImagePath", p)} onRemove={() => set("idCardImagePath", null)} />
            </div>
            <div className="space-y-1">
              <Label className="text-sm">สำเนาทะเบียนบ้าน</Label>
              <FileUpload label="อัปโหลดทะเบียนบ้าน" value={form.houseRegistrationImagePath} onUploadSuccess={(p) => set("houseRegistrationImagePath", p)} onRemove={() => set("houseRegistrationImagePath", null)} />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={isPending}>ยกเลิก</Button>
            <Button onClick={handleSubmit} disabled={isPending}>
              {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              ยืนยันข้อมูล
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Partner Detail Dialog ────────────────────────────────── */
function PartnerDetailDialog({ partner, onClose }: { partner: Partner; onClose: () => void }) {
  const buildings = [partner.buildingA && "ตึก A", partner.buildingB && "ตึก B"].filter(Boolean).join(", ");
  const net = (partner.buildingA ? (partner.salaryA ?? 0) : 0) + (partner.buildingB ? (partner.salaryB ?? 0) : 0);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ข้อมูลพาร์ตเนอร์</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-y-2 gap-x-4">
            <Kv k="ชื่อ-นามสกุล" v={partner.fullName} />
            <Kv k="ชื่อเล่น" v={partner.nickname} />
            <Kv k="ธุรกิจงานเกี่ยวกับ" v={partner.position} />
            <Kv k="เบอร์โทร" v={partner.phone} />
            <Kv k="เลขบัตรประชาชน" v={partner.idCardNumber} />
            <Kv k="ID LINE" v={partner.lineId} />
            <Kv k="Email" v={partner.email} />
            <Kv k="ทำงานในตึก" v={buildings || "-"} />
            <Kv k="วันเริ่มงาน" v={partner.startDate} />
            <Kv k="วันสิ้นสุด" v={partner.endDate} />
            {partner.buildingA && <Kv k="เงินเดือน ตึก A" v={partner.salaryA != null ? `${partner.salaryA.toLocaleString("th-TH")} บาท` : undefined} />}
            {partner.buildingA && <Kv k="จ่ายทุกวันที่ (ตึก A)" v={partner.payDayA != null ? String(partner.payDayA) : undefined} />}
            {partner.buildingB && <Kv k="เงินเดือน ตึก B" v={partner.salaryB != null ? `${partner.salaryB.toLocaleString("th-TH")} บาท` : undefined} />}
            {partner.buildingB && <Kv k="จ่ายทุกวันที่ (ตึก B)" v={partner.payDayB != null ? String(partner.payDayB) : undefined} />}
          </div>
          {net > 0 && (
            <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-semibold text-blue-800">
              รายได้สุทธิต่อคน: {net.toLocaleString("th-TH")} บาท
            </div>
          )}
          {partner.paymentChannel && (
            <div className="rounded-md border border-border p-3 space-y-1">
              <p className="text-xs text-muted-foreground font-medium">ช่องทางรับเงิน</p>
              {partner.paymentChannel === "bank" && (
                <>
                  <p className="text-sm font-medium">บัญชีธนาคาร: {partner.bankName || "-"}</p>
                  <p className="text-sm font-medium">เลขบัญชี: {partner.bankAccount || "-"}</p>
                </>
              )}
              {partner.paymentChannel === "truemoney" && (
                <p className="text-sm font-medium">TrueMoney: {partner.trueMoneyNumber || "-"}</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            <DocLink label="บัตรประชาชน" path={partner.idCardImagePath} />
            <DocLink label="ทะเบียนบ้าน" path={partner.houseRegistrationImagePath} />
          </div>
          <p className="text-xs text-muted-foreground">วันที่เพิ่ม: {new Date(partner.createdAt).toLocaleString("th-TH")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Delete Partner Confirm ───────────────────────────────── */
function DeletePartnerConfirm({ partner, onClose }: { partner: Partner; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useDeletePartner();

  async function handle() {
    await del.mutateAsync({ id: partner.id });
    qc.invalidateQueries({ queryKey: getListPartnersQueryKey() });
    onClose();
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ลบข้อมูลพาร์ตเนอร์?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ต้องการลบข้อมูลของ <strong>{partner.fullName}</strong> ออกจากระบบหรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={handle} disabled={del.isPending}>
            {del.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "ยืนยันลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Main Section ─────────────────────────────────────────── */
export function AdminEmployeesSection() {
  const { data, isLoading } = useListEmployees();
  const { data: partnerData, isLoading: partnerLoading } = useListPartners();
  const { manager: currentManager } = useAdminAuth();
  const isSuperAdmin = currentManager?.isSuperAdmin ?? false;

  const all: Employee[] = (data?.employees ?? []) as Employee[];
  const managers = all.filter((e) => e.isManager);
  const staffs = all.filter((e) => !e.isManager);
  const partners: Partner[] = (partnerData?.partners ?? []) as Partner[];

  const [showForm, setShowForm] = useState(false);
  const [showManagerForm, setShowManagerForm] = useState(false);
  const [editEmployee, setEditEmployee] = useState<{ emp: Employee; isManager: boolean } | null>(null);
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);
  const [deleteEmployee, setDeleteEmployee] = useState<Employee | null>(null);

  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [editPartner, setEditPartner] = useState<Partner | null>(null);
  const [viewPartner, setViewPartner] = useState<Partner | null>(null);
  const [deletePartner, setDeletePartner] = useState<Partner | null>(null);

  const canEditManager = (emp: Employee) =>
    isSuperAdmin || emp.id === currentManager?.id;

  const ManagerActionBtns = ({ emp }: { emp: Employee }) => (
    <div className="flex items-center justify-end gap-1">
      <Button size="icon" variant="outline" className="h-8 w-8" title="ดูข้อมูล" onClick={() => setViewEmployee(emp)}>
        <Eye className="w-4 h-4" />
      </Button>
      {canEditManager(emp) && (
        <Button size="icon" variant="outline" className="h-8 w-8" title="แก้ไข" onClick={() => setEditEmployee({ emp, isManager: true })}>
          <Pencil className="w-4 h-4" />
        </Button>
      )}
      {isSuperAdmin && (
        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" title="ลบ" onClick={() => setDeleteEmployee(emp)}>
          <Trash2 className="w-4 h-4" />
        </Button>
      )}
    </div>
  );

  const StaffActionBtns = ({ emp }: { emp: Employee }) => (
    <div className="flex items-center justify-end gap-1">
      <Button size="icon" variant="outline" className="h-8 w-8" title="ดูข้อมูล" onClick={() => setViewEmployee(emp)}>
        <Eye className="w-4 h-4" />
      </Button>
      <Button size="icon" variant="outline" className="h-8 w-8" title="แก้ไข" onClick={() => setEditEmployee({ emp, isManager: false })}>
        <Pencil className="w-4 h-4" />
      </Button>
      <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" title="ลบ" onClick={() => setDeleteEmployee(emp)}>
        <Trash2 className="w-4 h-4" />
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* ── ผู้บริหาร ──────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-semibold">ผู้บริหาร</h2>
          {isSuperAdmin && (
            <Button
              onClick={() => setShowManagerForm(true)}
              className="bg-yellow-400 hover:bg-yellow-300 text-black border-yellow-500"
            >
              <Plus className="w-4 h-4 mr-1" />
              เพิ่มผู้บริหาร
            </Button>
          )}
        </div>
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-yellow-50 border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">ชื่อ-นามสกุล</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">ตำแหน่ง</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">ตึก</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <tr key={i}><td colSpan={4} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td></tr>
                  ))
                ) : managers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                      <UserRound className="w-7 h-7 mx-auto mb-1 opacity-30" />
                      ยังไม่มีข้อมูลผู้บริหาร
                    </td>
                  </tr>
                ) : (
                  managers.map((emp) => {
                    const buildings = [emp.buildingA && "ตึก A", emp.buildingB && "ตึก B"].filter(Boolean).join(", ");
                    const isOwn = emp.id === currentManager?.id;
                    return (
                      <tr key={emp.id} className={`hover:bg-yellow-50/60 transition-colors ${isOwn ? "bg-yellow-50/30" : ""}`}>
                        <td className="px-4 py-3">
                          <div className="font-medium flex items-center gap-2">
                            {emp.fullName}
                            {isOwn && <span className="text-xs bg-yellow-200 text-yellow-800 px-1.5 py-0.5 rounded">คุณ</span>}
                          </div>
                          <div className="text-xs text-muted-foreground">{emp.nickname}</div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{emp.position}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{buildings || "-"}</td>
                        <td className="px-4 py-3"><ManagerActionBtns emp={emp} /></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── พนักงาน ────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-semibold">จัดการพนักงาน</h2>
          <Button onClick={() => setShowForm(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="w-4 h-4 mr-1" />
            เพิ่มพนักงาน
          </Button>
        </div>
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">ชื่อ-นามสกุล</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">ตำแหน่ง</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">เงินเดือน</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i}><td colSpan={4} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td></tr>
                  ))
                ) : staffs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      <UserRound className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      ยังไม่มีข้อมูลพนักงาน
                    </td>
                  </tr>
                ) : (
                  staffs.map((emp) => {
                    const buildings = [emp.buildingA && "A", emp.buildingB && "B"].filter(Boolean).join(", ");
                    const net = (emp.buildingA ? (emp.salaryA ?? 0) : 0) + (emp.buildingB ? (emp.salaryB ?? 0) : 0);
                    return (
                      <tr key={emp.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium">{emp.fullName}</div>
                          <div className="text-xs text-muted-foreground">{emp.nickname} · ตึก {buildings || "-"}</div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{emp.position}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                          {net > 0 ? `${net.toLocaleString("th-TH")} บาท` : "-"}
                        </td>
                        <td className="px-4 py-3"><StaffActionBtns emp={emp} /></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── พาร์ตเนอร์ธุรกิจ ──────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-semibold">พาร์ตเนอร์ธุรกิจ</h2>
          <Button onClick={() => setShowPartnerForm(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="w-4 h-4 mr-1" />
            เพิ่มพาร์ตเนอร์
          </Button>
        </div>
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">ชื่อ-นามสกุล</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">ธุรกิจงานเกี่ยวกับ</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">ค่าจ้าง</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {partnerLoading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <tr key={i}><td colSpan={4} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td></tr>
                  ))
                ) : partners.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      <UserRound className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      ยังไม่มีข้อมูลพาร์ตเนอร์
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => {
                    const buildings = [p.buildingA && "A", p.buildingB && "B"].filter(Boolean).join(", ");
                    const net = (p.buildingA ? (p.salaryA ?? 0) : 0) + (p.buildingB ? (p.salaryB ?? 0) : 0);
                    return (
                      <tr key={p.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium">{p.fullName}</div>
                          <div className="text-xs text-muted-foreground">{p.nickname} · ตึก {buildings || "-"}</div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">{p.position}</td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                          {net > 0 ? `${net.toLocaleString("th-TH")} บาท` : "-"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button size="icon" variant="outline" className="h-8 w-8" title="ดูข้อมูล" onClick={() => setViewPartner(p)}>
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="outline" className="h-8 w-8" title="แก้ไข" onClick={() => setEditPartner(p)}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10" title="ลบ" onClick={() => setDeletePartner(p)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showForm && <EmployeeFormDialog open onClose={() => setShowForm(false)} />}
      {showManagerForm && <EmployeeFormDialog open isManager onClose={() => setShowManagerForm(false)} />}
      {editEmployee && (
        <EmployeeFormDialog
          open
          isManager={editEmployee.isManager}
          onClose={() => setEditEmployee(null)}
          initial={toForm(editEmployee.emp)}
          editId={editEmployee.emp.id}
        />
      )}
      {viewEmployee && <EmployeeDetailDialog employee={viewEmployee} onClose={() => setViewEmployee(null)} />}
      {deleteEmployee && <DeleteEmployeeConfirm employee={deleteEmployee} onClose={() => setDeleteEmployee(null)} />}

      {showPartnerForm && <PartnerFormDialog open onClose={() => setShowPartnerForm(false)} />}
      {editPartner && (
        <PartnerFormDialog
          open
          onClose={() => setEditPartner(null)}
          initial={toPartnerForm(editPartner)}
          editId={editPartner.id}
        />
      )}
      {viewPartner && <PartnerDetailDialog partner={viewPartner} onClose={() => setViewPartner(null)} />}
      {deletePartner && <DeletePartnerConfirm partner={deletePartner} onClose={() => setDeletePartner(null)} />}
    </div>
  );
}
