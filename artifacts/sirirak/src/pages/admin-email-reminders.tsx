import { useState } from "react";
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
  getListReminderTenantsQueryOptions,
  getListReminderSchedulesQueryOptions,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReminderTenant } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const BUILDINGS = ["ทั้งหมด", "A", "B", "C"];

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
            — ห้อง {tenant.building}/{tenant.roomNumber}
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

function EmailOverrideDialog({
  tenant,
  open,
  onClose,
}: {
  tenant: ReminderTenant | null;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [email, setEmail] = useState(tenant?.emailOverride ?? tenant?.email ?? "");
  const upsertMut = useUpsertReminderSettings();

  const handleSave = async () => {
    if (!tenant) return;
    await upsertMut.mutateAsync({
      tenantId: tenant.id,
      data: { emailOverride: email || null },
    });
    await qc.invalidateQueries({ queryKey: getListReminderTenantsQueryOptions().queryKey });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ตั้งค่าอีเมลสำหรับส่ง</DialogTitle>
        </DialogHeader>
        {tenant && (
          <p className="text-sm text-muted-foreground mb-2">
            ผู้เช่า:{" "}
            <strong>
              {tenant.prefix}
              {tenant.firstName} {tenant.lastName}
            </strong>
            <br />
            อีเมลหลัก: {tenant.email}
          </p>
        )}
        <Input
          type="email"
          placeholder="อีเมลสำหรับส่ง (เว้นว่างเพื่อใช้อีเมลหลัก)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button onClick={handleSave} disabled={upsertMut.isPending}>
            {upsertMut.isPending ? "กำลังบันทึก…" : "บันทึก"}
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
            — ห้อง {tenant.building}/{tenant.roomNumber}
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

export function AdminEmailRemindersSection() {
  const qc = useQueryClient();
  const { data: tenants = [], isLoading: tenantsLoading } = useListReminderTenants();
  const { data: schedules = [], isLoading: schedulesLoading } = useListReminderSchedules();
  const excludeMut = useDeleteReminderSettings();
  const includeMut = useUpsertReminderSettings();
  const deleteScheduleMut = useDeleteReminderSchedule();

  const [building, setBuilding] = useState("ทั้งหมด");
  const [search, setSearch] = useState("");
  const [addScheduleTenant, setAddScheduleTenant] = useState<ReminderTenant | null>(null);
  const [emailTenant, setEmailTenant] = useState<ReminderTenant | null>(null);
  const [historyTenant, setHistoryTenant] = useState<ReminderTenant | null>(null);

  const filteredTenants = tenants.filter((t) => {
    if (building !== "ทั้งหมด" && t.building !== building) return false;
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

  const activeTenants = filteredTenants.filter((t) => !t.excluded);
  const excludedTenants = filteredTenants.filter((t) => t.excluded);

  const handleExclude = async (t: ReminderTenant) => {
    await excludeMut.mutateAsync({ tenantId: t.id });
    await qc.invalidateQueries({ queryKey: getListReminderTenantsQueryOptions().queryKey });
  };

  const handleInclude = async (t: ReminderTenant) => {
    await includeMut.mutateAsync({ tenantId: t.id, data: { emailOverride: t.emailOverride ?? null } });
    await qc.invalidateQueries({ queryKey: getListReminderTenantsQueryOptions().queryKey });
  };

  const handleDeleteSchedule = async (id: number) => {
    await deleteScheduleMut.mutateAsync({ id });
    await qc.invalidateQueries({ queryKey: getListReminderSchedulesQueryOptions().queryKey });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-lg font-semibold text-foreground">อีเมลเตือนชำระค่าที่พักอาศัย</h2>
        <span className="text-sm text-muted-foreground">
          ผู้เช่าที่มีสิทธิ์รับการแจ้งเตือน:{" "}
          <strong>{tenants.filter((t) => !t.excluded).length}</strong> ราย
        </span>
      </div>

      <Tabs defaultValue="tenants">
        <TabsList className="mb-4">
          <TabsTrigger value="tenants">รายชื่อผู้เช่า</TabsTrigger>
          <TabsTrigger value="schedules">ตารางนัดส่ง</TabsTrigger>
        </TabsList>

        {/* ========== TAB 1: TENANT LIST ========== */}
        <TabsContent value="tenants">
          <div className="flex flex-wrap gap-2 mb-4">
            {BUILDINGS.map((b) => (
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
                {b === "ทั้งหมด" ? "ทั้งหมด" : `ตึก ${b}`}
              </button>
            ))}
            <Input
              placeholder="ค้นหาชื่อ / ห้อง / อีเมล"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56"
            />
          </div>

          {tenantsLoading ? (
            <div className="text-center py-12 text-muted-foreground">กำลังโหลด…</div>
          ) : (
            <>
              <div className="rounded-lg border bg-card overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ชื่อผู้เช่า</TableHead>
                      <TableHead>ตึก/ห้อง</TableHead>
                      <TableHead>อีเมล</TableHead>
                      <TableHead>อีเมลแทน</TableHead>
                      <TableHead className="text-right">การจัดการ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeTenants.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="text-center text-muted-foreground py-8"
                        >
                          ไม่มีผู้เช่าในรายการ
                        </TableCell>
                      </TableRow>
                    ) : (
                      activeTenants.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {t.prefix}
                            {t.firstName} {t.lastName}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {t.building}/{t.roomNumber}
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
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setAddScheduleTenant(t)}
                              >
                                ตั้งนัดส่ง
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEmailTenant(t)}
                              >
                                แก้ไขอีเมล
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setHistoryTenant(t)}
                              >
                                ประวัติ
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => handleExclude(t)}
                                disabled={excludeMut.isPending}
                              >
                                ยกเว้น
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {excludedTenants.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    รายชื่อที่ถูกยกเว้น ({excludedTenants.length} ราย)
                  </h3>
                  <div className="rounded-lg border bg-muted/30 overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ชื่อผู้เช่า</TableHead>
                          <TableHead>ตึก/ห้อง</TableHead>
                          <TableHead>อีเมล</TableHead>
                          <TableHead className="text-right">การจัดการ</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {excludedTenants.map((t) => (
                          <TableRow key={t.id} className="opacity-60">
                            <TableCell className="font-medium whitespace-nowrap">
                              {t.prefix}
                              {t.firstName} {t.lastName}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {t.building}/{t.roomNumber}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {t.email}
                            </TableCell>
                            <TableCell>
                              <div className="flex justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleInclude(t)}
                                  disabled={includeMut.isPending}
                                >
                                  เพิ่มกลับ
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </>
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
                        {s.building}/{s.roomNumber}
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
                        <div className="flex gap-1.5 justify-end">
                          {s.status === "pending" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => handleDeleteSchedule(s.id)}
                              disabled={deleteScheduleMut.isPending}
                            >
                              ลบ
                            </Button>
                          )}
                          {s.status === "failed" && (
                            <span
                              className="text-xs text-red-600 max-w-[120px] truncate"
                              title={s.errorMessage ?? ""}
                            >
                              {s.errorMessage}
                            </span>
                          )}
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
      <EmailOverrideDialog
        tenant={emailTenant}
        open={emailTenant != null}
        onClose={() => setEmailTenant(null)}
      />
      <HistoryDialog
        tenant={historyTenant}
        open={historyTenant != null}
        onClose={() => setHistoryTenant(null)}
      />
    </div>
  );
}
