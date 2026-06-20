import { useState } from "react";
import { useListBuildings, useListBuildingRooms, useGetRoom, getListBuildingRoomsQueryKey } from "@workspace/api-client-react";
import { Link, useParams } from "wouter";
import { ArrowLeft, Building2, BedDouble, ChevronRight, ImageOff, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type RoomStatus = "available" | "unavailable" | "maintenance" | string;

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

/* ── Building list page ── */
function BuildingsPage() {
  const { data: buildings, isLoading } = useListBuildings();

  return (
    <div className="min-h-screen bg-dots">
      {/* Cover Header */}
      <header className="relative overflow-hidden bg-slate-800">
        <img
          src="/cover.jpeg"
          alt="หอพักศิริรักษ์ สงขลา"
          className="w-full h-36 sm:h-44 object-cover object-center block"
        />
        <div className="absolute inset-0 bg-black/20" />
        <div className="absolute top-3 left-3">
          <Link href="/">
            <button
              className="p-1.5 rounded-full bg-black/30 hover:bg-black/50 text-white transition-colors backdrop-blur-sm"
              aria-label="กลับหน้าหลัก"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4">
          <p className="text-sm font-semibold">ดูตัวอย่างห้องพัก</p>
          <p className="text-xs opacity-75">หอพักศิริรักษ์ สงขลา</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <p className="text-sm text-muted-foreground mb-6">เลือกตึกเพื่อดูห้องพักที่มีให้เช่า</p>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(buildings ?? []).map((b) => {
              const isComingSoon = b.status === "coming_soon";
              return (
                <div key={b.id}>
                  {isComingSoon ? (
                    <div className="relative rounded-xl border border-border bg-background p-6 flex flex-col items-center gap-3 opacity-60 cursor-not-allowed select-none">
                      <Building2 className="w-10 h-10 text-muted-foreground" />
                      <div className="text-center">
                        <p className="font-semibold text-foreground">{b.displayName}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{b.roomCount ?? 0} ห้อง</p>
                      </div>
                      <span className="absolute top-3 right-3 text-xs font-medium bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                        Coming Soon
                      </span>
                    </div>
                  ) : (
                    <Link href={`/rooms/${b.name}`}>
                      <div className="rounded-xl border border-border bg-background p-6 flex flex-col items-center gap-3 hover:border-primary/50 hover:shadow-md cursor-pointer transition-all group">
                        <Building2 className="w-10 h-10 text-primary group-hover:scale-110 transition-transform" />
                        <div className="text-center">
                          <p className="font-semibold text-foreground">{b.displayName}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{b.roomCount ?? 0} ห้อง</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-primary font-medium">
                          ดูห้องพัก <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

/* ── Room list for a building ── */
function RoomListPage({ buildingName }: { buildingName: string }) {
  const { data: buildings } = useListBuildings();
  const building = buildings?.find((b) => b.name === buildingName);
  const { data: rooms, isLoading } = useListBuildingRooms(
    building?.id ?? 0,
    { query: { queryKey: getListBuildingRoomsQueryKey(building?.id ?? 0), enabled: !!building } }
  );

  return (
    <div className="min-h-screen bg-dots">
      <header className="bg-primary text-primary-foreground py-4 px-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/rooms">
            <button className="p-1.5 rounded-full hover:bg-white/20 transition-colors" aria-label="กลับเลือกตึก">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-lg font-semibold">ตึก {buildingName}</h1>
            <p className="text-xs text-primary-foreground/70">รายการห้องพัก</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
          </div>
        ) : !rooms || rooms.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <BedDouble className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base">ยังไม่มีห้องพักในตึกนี้</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {rooms.map((room) => {
              const firstImage = room.images?.[0];
              return (
                <Link key={room.id} href={`/rooms/${buildingName}/${room.roomCode}`}>
                  <div className="group rounded-xl border border-border bg-background overflow-hidden hover:border-primary/50 hover:shadow-md cursor-pointer transition-all">
                    {firstImage ? (
                      <div className="h-40 overflow-hidden">
                        <img
                          src={`/api/storage${firstImage.imagePath}`}
                          alt={room.roomCode}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="h-40 bg-secondary flex items-center justify-center">
                        <ImageOff className="w-8 h-8 text-muted-foreground opacity-40" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-foreground">{room.roomCode}</p>
                          <p className="text-primary font-medium text-sm mt-0.5">
                            {room.price.toLocaleString("th-TH")} บาท/เดือน
                          </p>
                        </div>
                        <RoomStatusBadge status={room.status} />
                      </div>
                      {room.description && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{room.description}</p>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

/* ── Room detail page ── */
function RoomDetailPage({ roomCode }: { roomCode: string }) {
  const [activeImg, setActiveImg] = useState(0);
  const { data: room, isLoading } = useGetRoom(roomCode);

  return (
    <div className="min-h-screen bg-dots">
      <header className="bg-primary text-primary-foreground py-4 px-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href={`/rooms/${roomCode.split("-")[0] ?? ""}`}>
            <button className="p-1.5 rounded-full hover:bg-white/20 transition-colors" aria-label="กลับรายการห้อง">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-lg font-semibold">ห้อง {roomCode}</h1>
            <p className="text-xs text-primary-foreground/70">รายละเอียดห้องพัก</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !room ? (
          <div className="text-center py-16 text-muted-foreground">
            <p>ไม่พบข้อมูลห้อง</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Image gallery */}
            {room.images && room.images.length > 0 ? (
              <div className="space-y-2">
                <div className="rounded-xl overflow-hidden border border-border bg-secondary h-64 sm:h-80">
                  <img
                    src={`/api/storage${room.images[activeImg]?.imagePath}`}
                    alt={`${room.roomCode} รูปที่ ${activeImg + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                {room.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {room.images.map((img, idx) => (
                      <button
                        key={img.id}
                        onClick={() => setActiveImg(idx)}
                        className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-colors ${idx === activeImg ? "border-primary" : "border-transparent"}`}
                      >
                        <img src={`/api/storage${img.imagePath}`} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-secondary h-64 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <ImageOff className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">ยังไม่มีรูปภาพ</p>
                </div>
              </div>
            )}

            {/* Room info */}
            <div className="bg-background rounded-xl border border-border p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-foreground">ห้อง {room.roomCode}</h2>
                  {room.building && (
                    <p className="text-sm text-muted-foreground">{room.building.displayName}</p>
                  )}
                </div>
                <RoomStatusBadge status={room.status} />
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-2xl font-bold text-primary">
                  {room.price.toLocaleString("th-TH")} <span className="text-base font-normal text-muted-foreground">บาท/เดือน</span>
                </p>
              </div>

              {room.description && (
                <div className="border-t border-border pt-4">
                  <p className="text-sm font-medium text-foreground mb-1">รายละเอียด</p>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{room.description}</p>
                </div>
              )}
            </div>

            {/* CTA */}
            {room.status === "available" && (
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-3">
                <p className="text-sm font-medium text-foreground">สนใจเช่าห้องนี้?</p>
                <p className="text-xs text-muted-foreground">ติดต่อเราเพื่อสอบถามข้อมูลเพิ่มเติม</p>
                <div className="flex flex-wrap gap-2">
                  <a href="tel:0935847570" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
                    <Phone className="w-4 h-4" />
                    093-584-7570
                  </a>
                  <Link href="/">
                    <Button variant="outline" size="sm">ลงทะเบียนเช่าห้อง</Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

/* ── Router component ── */
export default function Rooms() {
  const params = useParams<{ building?: string; roomCode?: string }>();
  const building = params.building;
  const roomCode = params.roomCode;

  if (roomCode) return <RoomDetailPage roomCode={roomCode} />;
  if (building) return <RoomListPage buildingName={building} />;
  return <BuildingsPage />;
}
