import { useState } from "react";
import { useListTenants, useUpdateTenantStatus, useGetTenantStats, useDeleteTenant, getListTenantsQueryKey, getGetTenantStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { AdminLogin } from "@/pages/admin-login";
import { AdminRoomsSection } from "@/pages/admin-rooms";
import { AdminResidentsSection } from "@/pages/admin-residents";
import { AdminSettingsSection } from "@/pages/admin-settings";
import { AdminEmployeesSection } from "@/pages/admin-employees";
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
import { Search, ArrowLeft, ExternalLink, LogOut, Eye, CheckCircle, XCircle, BedDouble, Users, UserCog, Settings, Trash2, Loader2, Briefcase } from "lucide-react";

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

function DocLink({ label, path }: { label: string; path?: string | null }) {
  if (!path) return null;
  return (
    <a
      href={`/api/storage${path}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
      data-testid={`link-doc-${label}`}
    >
      <ExternalLink className="w-3 h-3" />
      {label}
    </a>
  );
}

function TenantDetailModal({ tenant, onClose }: { tenant: Tenant | null; onClose: () => void }) {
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
          {(tenant.paymentDepositAmount || tenant.paymentAdvanceAmount || tenant.paymentRentAmount || tenant.paymentOtherAmount) && (
            <Section title="ยอดชำระเงิน">
              {tenant.paymentDepositAmount && <Row label="ค่าประกัน" value={`${Number(tenant.paymentDepositAmount).toLocaleString("th-TH")} บาท`} />}
              {tenant.paymentAdvanceAmount && <Row label="ค่าล่วงหน้า" value={`${Number(tenant.paymentAdvanceAmount).toLocaleString("th-TH")} บาท`} />}
              {tenant.paymentRentAmount && <Row label="ค่าเช่า" value={`${Number(tenant.paymentRentAmount).toLocaleString("th-TH")} บาท`} />}
              {tenant.paymentOtherAmount && <Row label="ค่าอื่นๆ" value={`${Number(tenant.paymentOtherAmount).toLocaleString("th-TH")} บาท`} />}
            </Section>
          )}
          <Section title="เอกสารแนบ">
            <div className="flex flex-wrap gap-3">
              <DocLink label="บัตรประชาชน" path={tenant.idCardImagePath} />
              <DocLink label="ทะเบียนบ้าน" path={tenant.houseRegistrationImagePath} />
              <DocLink label="หนังสือเดินทาง" path={tenant.passportImagePath} />
              <DocLink label="ทะเบียนรถยนต์" path={tenant.carRegistrationImagePath} />
              <DocLink label="ทะเบียนรถจักรยานยนต์" path={tenant.motorcycleRegistrationImagePath} />
              <DocLink label="สลิปการโอนเงิน" path={tenant.depositSlipPath} />
              <DocLink label="สลิปค่าเช่า" path={tenant.rentSlipPath} />
              {tenant.depositSlipPaths && (() => {
                try {
                  const paths: string[] = JSON.parse(tenant.depositSlipPaths);
                  return paths.map((p, i) => <DocLink key={i} label={`สลิปที่ ${i + 1}`} path={p} />);
                } catch { return null; }
              })()}
              {!tenant.idCardImagePath && !tenant.houseRegistrationImagePath && !tenant.passportImagePath &&
                !tenant.depositSlipPath && !tenant.rentSlipPath && !tenant.depositSlipPaths && (
                <span className="text-muted-foreground">ไม่มีเอกสาร</span>
              )}
            </div>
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
  const [tab, setTab] = useState<"tenants" | "residents" | "rooms" | "employees" | "settings">("tenants");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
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
      <header className="bg-primary text-primary-foreground py-5 px-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold" data-testid="admin-title">ระบบหลังบ้าน Admin</h1>
            <p className="text-primary-foreground/70 text-xs">Sirirak Apartment Songkhla</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="outline" size="sm" className="bg-white/10 border-white/30 hover:bg-white/20 text-primary-foreground">
                <ArrowLeft className="w-4 h-4 mr-1" />
                หน้าลงทะเบียน
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/30 hover:bg-white/20 text-primary-foreground"
              onClick={() => { logout(); }}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4 mr-1" />
              ออกจากระบบ
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Tabs */}
        <div className="flex gap-2 border-b border-border pb-4">
          <button
            onClick={() => setTab("tenants")}
            className={[
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              tab === "tenants"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            ].join(" ")}
            data-testid="tab-tenants"
          >
            <Users className="w-4 h-4" />
            ผู้เช่า
          </button>
          <button
            onClick={() => setTab("residents")}
            className={[
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              tab === "residents"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            ].join(" ")}
            data-testid="tab-residents"
          >
            <UserCog className="w-4 h-4" />
            จัดการผู้พักอาศัย
          </button>
          <button
            onClick={() => setTab("rooms")}
            className={[
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              tab === "rooms"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            ].join(" ")}
            data-testid="tab-rooms"
          >
            <BedDouble className="w-4 h-4" />
            จัดการห้องพัก
          </button>
          <button
            onClick={() => setTab("employees")}
            className={[
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              tab === "employees"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            ].join(" ")}
            data-testid="tab-employees"
          >
            <Briefcase className="w-4 h-4" />
            พนักงาน
          </button>
          <button
            onClick={() => setTab("settings")}
            className={[
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              tab === "settings"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            ].join(" ")}
            data-testid="tab-settings"
          >
            <Settings className="w-4 h-4" />
            ตั้งค่าเว็บไซต์
          </button>
        </div>

        {tab === "residents" ? (
          <AdminResidentsSection />
        ) : tab === "settings" ? (
          <AdminSettingsSection />
        ) : tab === "rooms" ? (
          <AdminRoomsSection />
        ) : tab === "employees" ? (
          <AdminEmployeesSection />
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
