import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListBuildings,
  useListBuildingRooms,
  useCreateRoom,
  useUpdateRoom,
  useDeleteRoom,
  useAddRoomImage,
  useDeleteRoomImage,
  getListBuildingsQueryKey,
  getListBuildingRoomsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
import { Plus, Pencil, Trash2, ImagePlus, X, Loader2, BedDouble, ImageOff } from "lucide-react";

type BuildingStatus = "active" | "coming_soon" | "inactive" | string;
type RoomStatus = "available" | "unavailable" | "maintenance" | string;

type RoomImage = { id: number; roomId: number; imagePath: string; sortOrder: number };
type Room = {
  id: number; buildingId: number; roomNumber: string; roomCode: string;
  price: number; description?: string | null; status: string; images: RoomImage[];
};
type Building = { id: number; name: string; displayName: string; status: BuildingStatus; roomCount?: number };

function statusLabel(s: RoomStatus) {
  if (s === "available") return "ว่าง";
  if (s === "unavailable") return "ไม่ว่าง";
  if (s === "maintenance") return "ปรับปรุง";
  return s;
}

function RoomStatusBadge({ status }: { status: RoomStatus }) {
  if (status === "available")
    return <Badge className="bg-green-100 text-green-800 border border-green-200 hover:bg-green-100">{statusLabel(status)}</Badge>;
  if (status === "unavailable")
    return <Badge className="bg-red-100 text-red-800 border border-red-200 hover:bg-red-100">{statusLabel(status)}</Badge>;
  return <Badge className="bg-yellow-100 text-yellow-800 border border-yellow-200 hover:bg-yellow-100">{statusLabel(status)}</Badge>;
}

/* ── Image uploader for rooms ── */
function RoomImageUploader({ roomId, existingImages, onDone }: {
  roomId: number;
  existingImages: RoomImage[];
  onDone: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const addImage = useAddRoomImage();
  const deleteImage = useDeleteRoomImage();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 15 * 1024 * 1024) { setError("ขนาดไฟล์ต้องไม่เกิน 15 MB"); return; }
    if (!file.type.startsWith("image/")) { setError("รองรับเฉพาะไฟล์รูปภาพ"); return; }
    if (existingImages.length >= 6) { setError("อัปโหลดได้สูงสุด 6 รูปต่อห้อง"); return; }
    setUploading(true);
    try {
      const urlRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) throw new Error("ไม่สามารถขอ URL อัปโหลดได้");
      const { uploadURL, objectPath } = await urlRes.json() as { uploadURL: string; objectPath: string };
      const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!putRes.ok) throw new Error("อัปโหลดไฟล์ล้มเหลว");
      await addImage.mutateAsync({ id: roomId, data: { imagePath: objectPath, sortOrder: existingImages.length } });
      qc.invalidateQueries({ queryKey: getListBuildingRoomsQueryKey(0).slice(0, 1) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDelete = async (imageId: number) => {
    await deleteImage.mutateAsync({ imageId });
    qc.invalidateQueries({ queryKey: getListBuildingRoomsQueryKey(0).slice(0, 1) });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {existingImages.map((img) => (
          <div key={img.id} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border group">
            <img src={`/api/storage${img.imagePath}`} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => handleDelete(img.id)}
              disabled={deleteImage.isPending}
              className="absolute inset-0 bg-black/60 hidden group-hover:flex items-center justify-center text-white rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        {existingImages.length < 6 && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="w-20 h-20 rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors text-xs gap-1"
          >
            {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
            {!uploading && <span>เพิ่มรูป</span>}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">{existingImages.length}/6 รูป — แต่ละรูปไม่เกิน 15 MB</p>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
    </div>
  );
}

/* ── Room form modal ── */
type RoomFormValues = {
  buildingId: number;
  roomNumber: string;
  price: string;
  description: string;
  status: string;
};

function RoomFormModal({
  buildings,
  editRoom,
  defaultBuildingId,
  onClose,
  onSaved,
}: {
  buildings: Building[];
  editRoom: Room | null;
  defaultBuildingId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!editRoom;
  const activeBuildings = buildings.filter((b) => b.status !== "coming_soon");

  const [form, setForm] = useState<RoomFormValues>({
    buildingId: editRoom?.buildingId ?? defaultBuildingId ?? activeBuildings[0]?.id ?? 0,
    roomNumber: editRoom?.roomNumber ?? "",
    price: editRoom ? String(editRoom.price) : "",
    description: editRoom?.description ?? "",
    status: editRoom?.status ?? "available",
  });
  const [error, setError] = useState<string | null>(null);
  const [liveImages, setLiveImages] = useState<RoomImage[]>(editRoom?.images ?? []);

  const qc = useQueryClient();
  const createRoom = useCreateRoom();
  const updateRoom = useUpdateRoom();

  const { data: freshRoomList } = useListBuildingRooms(
    form.buildingId,
    { query: { queryKey: getListBuildingRoomsQueryKey(form.buildingId), enabled: isEdit && !!editRoom } }
  );

  const currentImages = isEdit
    ? (freshRoomList?.find((r) => r.id === editRoom?.id)?.images ?? liveImages)
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const price = parseInt(form.price, 10);
    if (!form.roomNumber.trim()) { setError("กรุณาระบุหมายเลขห้อง"); return; }
    if (isNaN(price) || price <= 0) { setError("กรุณาระบุราคาที่ถูกต้อง"); return; }

    const payload = {
      buildingId: Number(form.buildingId),
      roomNumber: form.roomNumber.trim(),
      price,
      description: form.description.trim() || null,
      status: form.status,
    };

    try {
      if (isEdit) {
        await updateRoom.mutateAsync({ id: editRoom!.id, data: payload });
      } else {
        await createRoom.mutateAsync({ data: payload });
      }
      qc.invalidateQueries({ queryKey: getListBuildingsQueryKey() });
      qc.invalidateQueries({ queryKey: getListBuildingRoomsQueryKey(form.buildingId) });
      onSaved();
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "เกิดข้อผิดพลาด กรุณาลองใหม่";
      setError(msg);
    }
  };

  const isPending = createRoom.isPending || updateRoom.isPending;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? `แก้ไขห้อง ${editRoom?.roomCode}` : "เพิ่มห้องใหม่"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {!isEdit && (
            <div className="space-y-1.5">
              <Label>ตึก <span className="text-destructive">*</span></Label>
              <Select value={String(form.buildingId)} onValueChange={(v) => setForm((f) => ({ ...f, buildingId: Number(v) }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeBuildings.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.displayName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>หมายเลขห้อง <span className="text-destructive">*</span></Label>
            <Input
              placeholder="เช่น 101, 102, 205"
              value={form.roomNumber}
              onChange={(e) => setForm((f) => ({ ...f, roomNumber: e.target.value }))}
            />
            <p className="text-xs text-muted-foreground">
              รหัสห้องที่จะสร้าง: <strong>
                {activeBuildings.find((b) => b.id === Number(form.buildingId))?.name ?? "?"}-{form.roomNumber || "???"}
              </strong>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>ราคาเช่ารายเดือน (บาท) <span className="text-destructive">*</span></Label>
            <Input
              type="number"
              placeholder="เช่น 3500"
              min={1}
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>สถานะห้อง</Label>
            <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="available">ว่าง</SelectItem>
                <SelectItem value="unavailable">ไม่ว่าง</SelectItem>
                <SelectItem value="maintenance">ปรับปรุง</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>รายละเอียดห้อง</Label>
            <Textarea
              placeholder="รายละเอียดเพิ่มเติม เช่น ขนาดห้อง เฟอร์นิเจอร์ที่มี..."
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          {error && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />กำลังบันทึก...</> : (isEdit ? "บันทึกการแก้ไข" : "เพิ่มห้อง")}
            </Button>
          </div>
        </form>

        {isEdit && (
          <div className="border-t border-border pt-4 mt-2 space-y-2">
            <p className="text-sm font-medium">รูปภาพห้อง ({currentImages.length}/6)</p>
            <RoomImageUploader
              roomId={editRoom!.id}
              existingImages={currentImages}
              onDone={() => {
                qc.invalidateQueries({ queryKey: getListBuildingRoomsQueryKey(form.buildingId) });
                setLiveImages(currentImages);
              }}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ── Delete confirmation ── */
function DeleteRoomConfirm({ room, onClose, onDeleted }: {
  room: Room;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const deleteRoom = useDeleteRoom();

  const handle = async () => {
    await deleteRoom.mutateAsync({ id: room.id });
    qc.invalidateQueries({ queryKey: getListBuildingsQueryKey() });
    qc.invalidateQueries({ queryKey: getListBuildingRoomsQueryKey(room.buildingId) });
    onDeleted();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ลบห้อง {room.roomCode}?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">การลบจะไม่สามารถย้อนกลับได้ รูปภาพทั้งหมดของห้องนี้จะถูกลบด้วย</p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={handle} disabled={deleteRoom.isPending}>
            {deleteRoom.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "ยืนยันลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Room list for a building ── */
function BuildingRoomList({
  building,
  buildings,
}: { building: Building; buildings: Building[] }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editRoom, setEditRoom] = useState<Room | null>(null);
  const [deleteRoom, setDeleteRoom] = useState<Room | null>(null);

  const { data: rooms, isLoading } = useListBuildingRooms(building.id);

  const isComingSoon = building.status === "coming_soon";

  if (isComingSoon) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        <BedDouble className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="text-base font-medium">ตึก {building.name} — ยังไม่เปิดให้บริการ</p>
        <p className="text-sm mt-1">Coming Soon</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{rooms?.length ?? 0} ห้องในระบบ</p>
        <Button size="sm" onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4 mr-1" />
          เพิ่มห้อง
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : !rooms || rooms.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground border border-dashed border-border rounded-xl">
          <BedDouble className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">ยังไม่มีห้องในตึกนี้</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-1" />
            เพิ่มห้องแรก
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {rooms.map((room) => {
            const firstImg = room.images?.[0];
            return (
              <div key={room.id} className="rounded-xl border border-border bg-background overflow-hidden">
                {firstImg ? (
                  <div className="h-36 overflow-hidden">
                    <img src={`/api/storage${firstImg.imagePath}`} alt={room.roomCode} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="h-36 bg-secondary flex items-center justify-center">
                    <ImageOff className="w-7 h-7 text-muted-foreground opacity-30" />
                  </div>
                )}
                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-foreground">{room.roomCode}</p>
                      <p className="text-primary text-sm font-medium">{room.price.toLocaleString("th-TH")} บาท/เดือน</p>
                    </div>
                    <RoomStatusBadge status={room.status} />
                  </div>
                  {room.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{room.description}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{room.images?.length ?? 0}/6 รูป</p>
                  <div className="flex gap-2 pt-1">
                    <Button size="sm" variant="outline" className="flex-1 h-8" onClick={() => setEditRoom(room as Room)}>
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      แก้ไข
                    </Button>
                    <Button size="sm" variant="destructive" className="h-8 w-8 p-0" onClick={() => setDeleteRoom(room as Room)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <RoomFormModal
          buildings={buildings}
          editRoom={null}
          defaultBuildingId={building.id}
          onClose={() => setShowAdd(false)}
          onSaved={() => setShowAdd(false)}
        />
      )}
      {editRoom && (
        <RoomFormModal
          buildings={buildings}
          editRoom={editRoom}
          defaultBuildingId={building.id}
          onClose={() => setEditRoom(null)}
          onSaved={() => setEditRoom(null)}
        />
      )}
      {deleteRoom && (
        <DeleteRoomConfirm
          room={deleteRoom}
          onClose={() => setDeleteRoom(null)}
          onDeleted={() => setDeleteRoom(null)}
        />
      )}
    </div>
  );
}

/* ── Main section ── */
export function AdminRoomsSection() {
  const { data: buildings, isLoading } = useListBuildings();
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(null);

  const activeBuildings = buildings ?? [];
  const currentBuilding = activeBuildings.find((b) => b.id === selectedBuildingId)
    ?? activeBuildings.find((b) => b.status === "active")
    ?? activeBuildings[0];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-24 rounded-lg" />)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Building tabs */}
      <div className="flex flex-wrap gap-2">
        {activeBuildings.map((b) => {
          const isSelected = (currentBuilding?.id === b.id);
          const isComingSoon = b.status === "coming_soon";
          return (
            <button
              key={b.id}
              onClick={() => setSelectedBuildingId(b.id)}
              className={[
                "px-4 py-2 rounded-lg text-sm font-medium border transition-colors",
                isSelected
                  ? "bg-primary text-primary-foreground border-primary"
                  : isComingSoon
                  ? "bg-muted text-muted-foreground border-border cursor-default opacity-60"
                  : "bg-background text-foreground border-border hover:border-primary/50",
              ].join(" ")}
            >
              {b.displayName}
              {isComingSoon && <span className="ml-1.5 text-xs opacity-70">(Coming Soon)</span>}
              <span className="ml-1.5 text-xs opacity-70">{b.roomCount ?? 0} ห้อง</span>
            </button>
          );
        })}
      </div>

      {/* Room list */}
      {currentBuilding && (
        <BuildingRoomList building={currentBuilding as Building} buildings={activeBuildings as Building[]} />
      )}
    </div>
  );
}
