import { useState, useMemo } from "react";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import {
  useListReminderTenants,
  useListReminderSchedules,
  useCreateReminderSchedules,
  useDeleteReminderSchedule,
  useUpsertReminderSettings,
  useDeleteReminderSettings,
  useGetReminderHistory,
  useUpdateTenant,
  useListTenants,
  getListReminderTenantsQueryOptions,
  getListReminderSchedulesQueryOptions,
  getListTenantsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReminderTenant } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";

const BUILDING_FILTERS = ["ทั้งหมด", "ตึก A", "ตึก B", "ตึก C"];
const BUILDING_OPTIONS = ["ตึก A", "ตึก B"];
const ROOMS = ["101","102","103","201","202","203","301","302","303","401","402","403"];

function normBuilding(b: string): string {
  const code = b.match(/[ABC]/)?.[0];
  return code ? `ตึก ${code}` : b;
}

function statusBadge(status: string) {
  if (status === "sent")
    return <Badge className="bg-green-100 text-green-800 border-green-200">ส่งแล้ว</Badge>;
  if (status === "pending")
    return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">รอส่ง</Badge>;
  if (status === "failed")
    return <Badge className="bg-red-100 text-red-800 border-red-200">ล้มเหลว</Badge>;
  if (status === "cancelled")
    return <Badge className="bg-gray-100 text-gray-700 border-gray-200">ยกเลิก</Badge>;
  return <Badge variant="outline">{status}</Badge>;
}

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "—";
  try {
    return format(new Date(iso), "d MMM yyyy HH:mm", { locale: th });
  } catch {
    return iso;
  }
}

function AddScheduleDialog({
  tenant,
  open,
  onClose,
}: {
  tenant: ReminderTenant | null;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [dates, setDates] = useState<string[]>([""]);
  const createMut = useCreateReminderSchedules();

  const handleAdd = () => setDates((d) => [...d, ""]);
  const handleRemove = (i: number) => setDates((d) => d.filter((_, idx) => idx !== i));
  const handleChange = (i: number, v: string) =>
    setDates((d) => d.map((x, idx) => (idx === i ? v : x)));

  const handleSubmit = async () => {
    if (!tenant) return;
    const valid = dates.filter((d) => d.trim() !== "");
    if (valid.length === 0) return;
    await createMut.mutateAsync({
      data: { tenantId: tenant.id, scheduledAts: valid.map((d) => new Date(d).toISOString()) },
    });
    await qc.invalidateQueries({ queryKey: getListReminderSchedulesQueryOptions().queryKey });
    setDates([""]);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>ตั้งเวลาส่งอีเมลเตือน</DialogTitle>
        </DialogHeader>
        {tenant && (
          <p className="text-sm text-muted-foreground mb-2">
            ผู้เช่า:{" "}
            <strong>
              {tenant.prefix}
              {tenant.firstName} {tenant.lastName}
            </strong>{" "}
            — ห้อง {normBuilding(tenant.building)}/{tenant.roomNumber}
          </p>
        )}
        <div className="space-y-2">
          {dates.map((d, i) => (
            <div key={i} className="flex gap-2">
              <Input
                type="datetime-local"
                value={d}
                onChange={(e) => handleChange(i, e.target.value)}
                className="flex-1"
              />
              {dates.length > 1 && (
                <Button variant="ghost" size="sm" onClick={() => handleRemove(i)}>
                  ✕
                </Button>
              )}
            </div>
          ))}
        </div>
        <Button variant="outline" size="sm" className="mt-2 w-full" onClick={handleAdd}>
          + เพิ่มวันที่
        </Button>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSubmit} disabled={createMut.isPending}>
            {createMut.isPending ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditTenantReminderDialog({
  tenant,
  open,
  onClose,
}: {
  tenant: ReminderTenant | null;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [email, setEmail] = useState(tenant?.emailOverride ?? "");
  const [selectedBuilding, setSelectedBuilding] = useState(
    BUILDING_OPTIONS.includes(normBuilding(tenant?.building ?? ""))
      ? normBuilding(tenant?.building ?? "")
      : "ตึก A"
  );
  const [selectedRoom, setSelectedRoom] = useState(tenant?.roomNumber ?? "");
  const upsertMut = useUpsertReminderSettings();
  const updateTenantMut = useUpdateTenant();

  const handleSave = async () => {
    if (!tenant) return;
    const promises: Promise<unknown>[] = [];

    promises.push(
      upsertMut.mutateAsync({
        tenantId: tenant.id,
        data: { emailOverride: email.trim() || null },
      })
    );

    const buildingChanged = normBuilding(tenant.building) !== selectedBuilding;
    const roomChanged = tenant.roomNumber !== selectedRoom;
    if (buildingChanged || roomChanged) {
      promises.push(
        updateTenantMut.mutateAsync({
          id: tenant.id,
          data: {
            building: selectedBuilding,
            roomNumber: selectedRoom,
          },
        })
      );
    }

    await Promise.all(promises);
    await qc.invalidateQueries({ queryKey: getListReminderTenantsQueryOptions().queryKey });
    await qc.invalidateQueries({ queryKey: getListTenantsQueryKey() });
    onClose();
  };

  const isPending = upsertMut.isPending || updateTenantMut.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>แก้ไขข้อมูลการแจ้งเตือน</DialogTitle>
        </DialogHeader>
        {tenant && (
          <p className="text-sm text-muted-foreground mb-3">
            ผู้เช่า:{" "}
            <strong>
              {tenant.prefix}
              {tenant.firstName} {tenant.lastName}
            </strong>
          </p>
        )}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>ตึก</Label>
            <Select value={selectedBuilding} onValueChange={setSelectedBuilding}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BUILDING_OPTIONS.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>ห้อง</Label>
            <Select value={selectedRoom} onValueChange={setSelectedRoom}>
              <SelectTrigger>
                <SelectValue placeholder="เลือกห้อง" />
              </SelectTrigger>
              <SelectContent>
                {ROOMS.map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>อีเมลสำหรับส่ง (ทับอีเมลหลัก)</Label>
            <Input
              type="email"
              placeholder={`${tenant?.email ?? ""} (เว้นว่างเพื่อใช้อีเมลหลัก)`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {tenant?.email && (
              <p className="text-xs text-muted-foreground">อีเมลหลัก: {tenant.email}</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HistoryDialog({
  tenant,
  open,
  onClose,
}: {
  tenant: ReminderTenant | null;
  open: boolean;
  onClose: () => void;
}) {
  const { data: history = [] } = useGetReminderHistory(tenant?.id ?? 0, {
    query: { enabled: open && tenant != null, queryKey: ["reminderHistory", tenant?.id] },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>ประวัติการส่งอีเมล</DialogTitle>
        </DialogHeader>
        {tenant && (
          <p className="text-sm text-muted-foreground mb-2">
            ผู้เช่า:{" "}
            <strong>
              {tenant.prefix}
              {tenant.firstName} {tenant.lastName}
            </strong>{" "}
            — ห้อง {normBuilding(tenant.building)}/{tenant.roomNumber}
          </p>
        )}
        {history.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">ยังไม่มีประวัติการส่ง</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>กำหนดส่ง</TableHead>
                <TableHead>สถานะ</TableHead>
                <TableHead>ส่งเมื่อ</TableHead>
                <TableHead>อีเมลที่ส่ง</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="whitespace-nowrap">{fmtDate(h.scheduledAt)}</TableCell>
                  <TableCell>{statusBadge(h.status)}</TableCell>
                  <TableCell className="whitespace-nowrap">{fmtDate(h.sentAt)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {h.emailUsed ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ปิด
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RestoreTenantDialog({
  open,
  onClose,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  onRestored: () => void;
}) {
  const [search, setSearch] = useState("");
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const includeMut = useUpsertReminderSettings();

  const { data: tenantsData, isLoading } = useListTenants(
    { status: "confirmed", page: 1 },
    { query: { queryKey: ["allConfirmedTenants"], enabled: open } }
  );

  const allTenants = useMemo(() => {
    const items = Array.isArray(tenantsData)
      ? tenantsData
      : (tenantsData as { tenants?: unknown[] } | undefined)?.tenants ?? [];
    return items as Array<{
      id: number;
      prefix: string;
      firstName: string;
      lastName: string;
      building: string;
      roomNumber: string;
      email: string;
    }>;
  }, [tenantsData]);

  const filtered = useMemo(() => {
    if (!search.trim()) return allTenants;
    const q = search.toLowerCase();
    return allTenants.filter(
      (t) =>
        t.firstName.toLowerCase().includes(q) ||
        t.lastName.toLowerCase().includes(q) ||
        (t.prefix ?? "").toLowerCase().includes(q)
    );
  }, [allTenants, search]);

  const handleRestore = async (t: typeof allTenants[0]) => {
    setRestoringId(t.id);
    try {
      await includeMut.mutateAsync({ tenantId: t.id, data: { emailOverride: null } });
      onRestored();
      onClose();
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>เพิ่มชื่อกลับเข้าระบบแจ้งเตือน</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground -mt-1">
          เลือกชื่อผู้เช่าที่ต้องการเพิ่มกลับเข้าสู่รายการส่งอีเมลแจ้งเตือน
        </p>
        <Input
          placeholder="ค้นหาชื่อ หรือ นามสกุล…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mt-1"
          autoFocus
        />
        <div className="max-h-80 overflow-y-auto rounded-md border mt-1">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">กำลังโหลด…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">ไม่พบรายชื่อ</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">ชื่อ-นามสกุล</th>
                  <th className="text-left px-3 py-2 font-medium">ตึก/ห้อง</th>
                  <th className="text-left px-3 py-2 font-medium">อีเมล</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((t, i) => (
                  <tr
                    key={t.id}
                    className={i % 2 === 0 ? "bg-white" : "bg-muted/20"}
                  >
                    <td className="px-3 py-2 font-medium whitespace-nowrap">
                      {t.prefix}{t.firstName} {t.lastName}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      {normBuilding(t.building)}/{t.roomNumber}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground truncate max-w-[140px]">
                      {t.email}
                    </td>
                    <td className="px-3 py-2">
                      <Button
                        size="sm"
                        onClick={() => handleRestore(t)}
                        disabled={restoringId === t.id || includeMut.isPending}
                        className="whitespace-nowrap"
                      >
                        {restoringId === t.id ? "กำลังเพิ่ม…" : "เพิ่มกลับ"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ปิด
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminEmailRemindersSection() {
  const qc = useQueryClient();
  const { data: tenants = [], isLoading: tenantsLoading } = useListReminderTenants({
    query: { queryKey: ["reminderTenants"], refetchInterval: 5000, refetchOnWindowFocus: true },
  });
  const { data: schedules = [], isLoading: schedulesLoading } = useListReminderSchedules({
    query: { queryKey: ["reminderSchedules"], refetchInterval: 5000, refetchOnWindowFocus: true },
  });
  const excludeMut = useDeleteReminderSettings();
  const includeMut = useUpsertReminderSettings();
  const deleteScheduleMut = useDeleteReminderSchedule();

  const [building, setBuilding] = useState("ทั้งหมด");
  const [search, setSearch] = useState("");
  const [addScheduleTenant, setAddScheduleTenant] = useState<ReminderTenant | null>(null);
  const [editTenant, setEditTenant] = useState<ReminderTenant | null>(null);
  const [historyTenant, setHistoryTenant] = useState<ReminderTenant | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTenant, setDeleteTenant] = useState<ReminderTenant | null>(null);
  const [deleteScheduleId, setDeleteScheduleId] = useState<number | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);

  const filteredTenants = tenants.filter((t) => {
    if (building !== "ทั้งหมด" && normBuilding(t.building) !== building) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        t.firstName.toLowerCase().includes(q) ||
        t.lastName.toLowerCase().includes(q) ||
        t.roomNumber.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleToggleExclude = async (t: ReminderTenant) => {
    setTogglingId(t.id);
    try {
      if (t.excluded) {
        await includeMut.mutateAsync({ tenantId: t.id, data: { emailOverride: t.emailOverride ?? null } });
      } else {
        await excludeMut.mutateAsync({ tenantId: t.id });
      }
      await qc.invalidateQueries({ queryKey: ["reminderTenants"] });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteSchedule = async (id: number) => {
    await deleteScheduleMut.mutateAsync({ id });
    await qc.invalidateQueries({ queryKey: ["reminderSchedules"] });
    setDeleteScheduleId(null);
  };

  const handleDeleteTenantFromList = async () => {
    if (!deleteTenant) return;
    await excludeMut.mutateAsync({ tenantId: deleteTenant.id });
    await qc.invalidateQueries({ queryKey: ["reminderTenants"] });
    setDeleteTenant(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-lg font-semibold text-foreground">อีเมลเตือนชำระค่าที่พักอาศัย</h2>
        <span className="text-sm text-muted-foreground">
          ผู้เช่าที่มีสิทธิ์รับการแจ้งเตือน:{" "}
          <strong>{tenants.filter((t) => !t.excluded).length}</strong> ราย
        </span>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto bg-yellow-400 hover:bg-yellow-500 border-yellow-500 text-black font-semibold"
          onClick={() => setRestoreOpen(true)}
        >
          เพิ่มชื่อกลับเข้าระบบอีกครั้ง
        </Button>
      </div>

      <Tabs defaultValue="tenants">
        <TabsList className="mb-4">
          <TabsTrigger value="tenants">รายชื่อผู้เช่า</TabsTrigger>
          <TabsTrigger value="schedules">ตารางนัดส่ง</TabsTrigger>
        </TabsList>

        {/* ========== TAB 1: TENANT LIST ========== */}
        <TabsContent value="tenants">
          <div className="flex flex-wrap gap-2 mb-4">
            {BUILDING_FILTERS.map((b) => (
              <button
                key={b}
                onClick={() => setBuilding(b)}
                className={[
                  "px-3 py-1.5 rounded-md text-sm font-medium border transition-colors",
                  building === b
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:border-primary/50",
                ].join(" ")}
              >
                {b}
              </button>
            ))}
            <Input
              placeholder="ค้นหาชื่อ / ห้อง / อีเมล"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-52"
            />
          </div>

          {tenantsLoading ? (
            <div className="text-center py-12 text-muted-foreground">กำลังโหลด…</div>
          ) : (
            <div className="rounded-lg border bg-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">
                      <span className="text-xs text-muted-foreground">ไม่ส่ง</span>
                    </TableHead>
                    <TableHead>ชื่อผู้เช่า</TableHead>
                    <TableHead>ตึก/ห้อง</TableHead>
                    <TableHead>อีเมล</TableHead>
                    <TableHead>อีเมลแทน</TableHead>
                    <TableHead className="text-right">การจัดการ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTenants.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        ไม่มีผู้เช่าในรายการ
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTenants.map((t) => (
                      <TableRow
                        key={t.id}
                        className={t.excluded ? "opacity-50 bg-muted/20" : ""}
                      >
                        <TableCell className="text-center">
                          <Checkbox
                            checked={t.excluded}
                            disabled={togglingId === t.id}
                            onCheckedChange={() => handleToggleExclude(t)}
                            title={t.excluded ? "คลิกเพื่อเปิดการส่งอีเมล" : "คลิกเพื่อหยุดส่งอีเมล"}
                          />
                        </TableCell>
                        <TableCell className="font-medium whitespace-nowrap">
                          {t.prefix}
                          {t.firstName} {t.lastName}
                          {t.excluded && (
                            <span className="ml-2 text-xs text-muted-foreground font-normal">(ไม่ส่ง)</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {normBuilding(t.building)}/{t.roomNumber}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {t.email}
                        </TableCell>
                        <TableCell className="text-sm">
                          {t.emailOverride ? (
                            <span className="text-blue-700">{t.emailOverride}</span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1.5 justify-end flex-wrap">
                            {!t.excluded && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setAddScheduleTenant(t)}
                              >
                                ตั้งนัดส่ง
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditTenant(t)}
                            >
                              แก้ไข
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => setDeleteTenant(t)}
                            >
                              ลบ
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setHistoryTenant(t)}
                            >
                              ประวัติ
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ========== TAB 2: SCHEDULES ========== */}
        <TabsContent value="schedules">
          {schedulesLoading ? (
            <div className="text-center py-12 text-muted-foreground">กำลังโหลด…</div>
          ) : schedules.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              ยังไม่มีรายการนัดส่ง — ไปที่แท็บ "รายชื่อผู้เช่า" เพื่อตั้งนัดส่ง
            </div>
          ) : (
            <div className="rounded-lg border bg-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ผู้เช่า</TableHead>
                    <TableHead>ตึก/ห้อง</TableHead>
                    <TableHead>กำหนดส่ง</TableHead>
                    <TableHead>สถานะ</TableHead>
                    <TableHead>ส่งเมื่อ</TableHead>
                    <TableHead>อีเมลที่ส่ง</TableHead>
                    <TableHead className="text-right">จัดการ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {s.tenantName}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {normBuilding(s.building)}/{s.roomNumber}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{fmtDate(s.scheduledAt)}</TableCell>
                      <TableCell>{statusBadge(s.status)}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {fmtDate(s.sentAt)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[160px] truncate">
                        {s.emailUsed ?? "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1.5 justify-end items-center">
                          {s.status === "failed" && s.errorMessage && (
                            <span
                              className="text-xs text-red-600 max-w-[100px] truncate"
                              title={s.errorMessage}
                            >
                              {s.errorMessage}
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => {
                              if (s.status === "pending") {
                                handleDeleteSchedule(s.id);
                              } else {
                                setDeleteScheduleId(s.id);
                              }
                            }}
                            disabled={deleteScheduleMut.isPending}
                          >
                            ลบ
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AddScheduleDialog
        tenant={addScheduleTenant}
        open={addScheduleTenant != null}
        onClose={() => setAddScheduleTenant(null)}
      />
      <EditTenantReminderDialog
        tenant={editTenant}
        open={editTenant != null}
        onClose={() => setEditTenant(null)}
      />
      <HistoryDialog
        tenant={historyTenant}
        open={historyTenant != null}
        onClose={() => setHistoryTenant(null)}
      />

      <RestoreTenantDialog
        open={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        onRestored={() => qc.invalidateQueries({ queryKey: ["reminderTenants"] })}
      />

      {/* ยืนยันลบผู้เช่าออกจากรายการ */}
      <AlertDialog open={deleteTenant != null} onOpenChange={(o) => !o && setDeleteTenant(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>นำออกจากรายการแจ้งเตือนอีเมล</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  ต้องการนำ{" "}
                  <strong>
                    {deleteTenant?.prefix}{deleteTenant?.firstName} {deleteTenant?.lastName}
                  </strong>{" "}
                  ออกจากรายการส่งอีเมลแจ้งเตือนชำระค่าเช่า?
                </p>
                <p className="text-green-700 font-medium">
                  ✓ ข้อมูลผู้เช่าในระบบยังคงอยู่ครบถ้วน ไม่ถูกลบออกจากฐานข้อมูล
                </p>
                <p className="text-muted-foreground">
                  การดำเนินการนี้มีผลเฉพาะเมนูแจ้งเตือนชำระค่าเช่าเท่านั้น สามารถเพิ่มกลับได้ตลอดเวลา
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleDeleteTenantFromList}
              disabled={excludeMut.isPending}
            >
              {excludeMut.isPending ? "กำลังลบ…" : "ยืนยันลบ"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ยืนยันลบประวัติการส่ง */}
      <AlertDialog open={deleteScheduleId != null} onOpenChange={(o) => !o && setDeleteScheduleId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ลบประวัติการส่ง</AlertDialogTitle>
            <AlertDialogDescription>
              ต้องการลบรายการนัดส่งนี้ออกจากประวัติ? การลบไม่สามารถย้อนกลับได้
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => deleteScheduleId != null && handleDeleteSchedule(deleteScheduleId)}
              disabled={deleteScheduleMut.isPending}
            >
              {deleteScheduleMut.isPending ? "กำลังลบ…" : "ยืนยันลบ"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
