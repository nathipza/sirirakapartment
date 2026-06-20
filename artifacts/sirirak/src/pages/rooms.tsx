import { useState } from "react";
import { useListBuildings, useListBuildingRooms, useGetRoom, getListBuildingRoomsQueryKey, useGetSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Link, useParams } from "wouter";
import { ArrowLeft, Building2, BedDouble, ChevronRight, ImageOff, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLang } from "@/contexts/LanguageContext";

// ── Translations ──────────────────────────────────────────────────────────────
const T = {
  th: {
    lang_switch: "EN",
    back_home: "กลับหน้าหลัก",
    header_title: "ดูตัวอย่างห้องพัก",
    header_sub: "หอพักศิริรักษ์ สงขลา",
    select_building: "เลือกตึกเพื่อดูห้องพักที่มีให้เช่า",
    rooms_count: "ห้อง",
    view_rooms: "ดูห้องพัก",
    coming_soon: "Coming Soon",
    back_buildings: "กลับเลือกตึก",
    building_prefix: "ตึก",
    room_list: "รายการห้องพัก",
    no_rooms: "ยังไม่มีห้องพักในตึกนี้",
    back_room_list: "กลับรายการห้อง",
    room_detail: "รายละเอียดห้องพัก",
    room_prefix: "ห้อง",
    no_image: "ยังไม่มีรูปภาพ",
    not_found: "ไม่พบข้อมูลห้อง",
    price_unit: "บาท/เดือน",
    description: "รายละเอียด",
    interested: "สนใจเช่าห้องนี้?",
    contact_us: "ติดต่อเราเพื่อสอบถามข้อมูลเพิ่มเติม",
    register: "ลงทะเบียนเช่าห้อง",
    status_available: "ว่าง",
    status_unavailable: "ไม่ว่าง",
    status_maintenance: "ปรับปรุง",
  },
  en: {
    lang_switch: "ไทย",
    back_home: "Back to Home",
    header_title: "View Rooms",
    header_sub: "Sirirak Apartment Songkhla",
    select_building: "Select a building to view available rooms",
    rooms_count: "rooms",
    view_rooms: "View Rooms",
    coming_soon: "Coming Soon",
    back_buildings: "Back to Buildings",
    building_prefix: "Building",
    room_list: "Room List",
    no_rooms: "No rooms available in this building yet",
    back_room_list: "Back to Room List",
    room_detail: "Room Details",
    room_prefix: "Room",
    no_image: "No images yet",
    not_found: "Room not found",
    price_unit: "THB/month",
    description: "Description",
    interested: "Interested in this room?",
    contact_us: "Contact us for more information",
    register: "Register to Rent",
    status_available: "Available",
    status_unavailable: "Occupied",
    status_maintenance: "Maintenance",
  },
} as const;

type RoomStatus = "available" | "unavailable" | "maintenance" | string;

function RoomStatusBadge({ status, tr }: {
  status: RoomStatus;
  tr: { status_available: string; status_unavailable: string; status_maintenance: string };
}) {
  const label =
    status === "available" ? tr.status_available :
    status === "unavailable" ? tr.status_unavailable :
    status === "maintenance" ? tr.status_maintenance : status;

  if (status === "available")
    return <Badge className="bg-green-100 text-green-800 border border-green-200 hover:bg-green-100">{label}</Badge>;
  if (status === "unavailable")
    return <Badge className="bg-red-100 text-red-800 border border-red-200 hover:bg-red-100">{label}</Badge>;
  return <Badge className="bg-yellow-100 text-yellow-800 border border-yellow-200 hover:bg-yellow-100">{label}</Badge>;
}

/* ── Building list page ── */
function BuildingsPage() {
  const { data: buildings, isLoading } = useListBuildings();
  const { lang, toggleLang } = useLang();
  const tr = T[lang];

  return (
    <div className="min-h-screen bg-dots">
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
              aria-label={tr.back_home}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
        </div>
        <div className="absolute top-3 right-3">
          <button
            onClick={toggleLang}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white/80 hover:bg-white text-slate-700 shadow transition-colors backdrop-blur-sm"
          >
            {tr.lang_switch}
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-primary/90 text-primary-foreground py-2 px-4">
          <p className="text-sm font-semibold">{tr.header_title}</p>
          <p className="text-xs opacity-75">{tr.header_sub}</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <p className="text-sm text-muted-foreground mb-6">{tr.select_building}</p>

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
                        <p className="text-xs text-muted-foreground mt-0.5">{b.roomCount ?? 0} {tr.rooms_count}</p>
                      </div>
                      <span className="absolute top-3 right-3 text-xs font-medium bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                        {tr.coming_soon}
                      </span>
                    </div>
                  ) : (
                    <Link href={`/rooms/${b.name}`}>
                      <div className="rounded-xl border border-border bg-background p-6 flex flex-col items-center gap-3 hover:border-primary/50 hover:shadow-md cursor-pointer transition-all group">
                        <Building2 className="w-10 h-10 text-primary group-hover:scale-110 transition-transform" />
                        <div className="text-center">
                          <p className="font-semibold text-foreground">{b.displayName}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{b.roomCount ?? 0} {tr.rooms_count}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-primary font-medium">
                          {tr.view_rooms} <ChevronRight className="w-3.5 h-3.5" />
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
  const { lang, toggleLang } = useLang();
  const tr = T[lang];

  return (
    <div className="min-h-screen bg-dots">
      <header className="bg-primary text-primary-foreground py-4 px-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/rooms">
              <button className="p-1.5 rounded-full hover:bg-white/20 transition-colors" aria-label={tr.back_buildings}>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </Link>
            <div>
              <h1 className="text-lg font-semibold">{tr.building_prefix} {buildingName}</h1>
              <p className="text-xs text-primary-foreground/70">{tr.room_list}</p>
            </div>
          </div>
          <button
            onClick={toggleLang}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white/20 hover:bg-white/30 text-white transition-colors"
          >
            {tr.lang_switch}
          </button>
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
            <p className="text-base">{tr.no_rooms}</p>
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
                            {room.price.toLocaleString("th-TH")} {tr.price_unit}
                          </p>
                        </div>
                        <RoomStatusBadge status={room.status} tr={tr} />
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
  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const { lang, toggleLang } = useLang();
  const tr = T[lang];

  const phones = (settings?.contactPhones ?? "")
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);
  const firstPhone = phones[0] ?? "";
  const firstPhoneTel = firstPhone.replace(/[^0-9+]/g, "");

  return (
    <div className="min-h-screen bg-dots">
      <header className="bg-primary text-primary-foreground py-4 px-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href={`/rooms/${roomCode.split("-")[0] ?? ""}`}>
              <button className="p-1.5 rounded-full hover:bg-white/20 transition-colors" aria-label={tr.back_room_list}>
                <ArrowLeft className="w-5 h-5" />
              </button>
            </Link>
            <div>
              <h1 className="text-lg font-semibold">{tr.room_prefix} {roomCode}</h1>
              <p className="text-xs text-primary-foreground/70">{tr.room_detail}</p>
            </div>
          </div>
          <button
            onClick={toggleLang}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-white/20 hover:bg-white/30 text-white transition-colors"
          >
            {tr.lang_switch}
          </button>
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
            <p>{tr.not_found}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Image gallery */}
            {room.images && room.images.length > 0 ? (
              <div className="space-y-2">
                <div className="rounded-xl overflow-hidden border border-border bg-secondary h-64 sm:h-80">
                  <img
                    src={`/api/storage${room.images[activeImg]?.imagePath}`}
                    alt={`${room.roomCode} ${lang === "en" ? "photo" : "รูปที่"} ${activeImg + 1}`}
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
                  <p className="text-sm">{tr.no_image}</p>
                </div>
              </div>
            )}

            {/* Room info */}
            <div className="bg-background rounded-xl border border-border p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-foreground">{tr.room_prefix} {room.roomCode}</h2>
                  {room.building && (
                    <p className="text-sm text-muted-foreground">{room.building.displayName}</p>
                  )}
                </div>
                <RoomStatusBadge status={room.status} tr={tr} />
              </div>

              <div className="border-t border-border pt-4">
                <p className="text-2xl font-bold text-primary">
                  {room.price.toLocaleString("th-TH")} <span className="text-base font-normal text-muted-foreground">{tr.price_unit}</span>
                </p>
              </div>

              {room.description && (
                <div className="border-t border-border pt-4">
                  <p className="text-sm font-medium text-foreground mb-1">{tr.description}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{room.description}</p>
                </div>
              )}
            </div>

            {/* CTA */}
            {room.status === "available" && (
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-3">
                <p className="text-sm font-medium text-foreground">{tr.interested}</p>
                <p className="text-xs text-muted-foreground">{tr.contact_us}</p>
                <div className="flex flex-wrap gap-2">
                  {firstPhone ? (
                    <a
                      href={`tel:${firstPhoneTel}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                      {firstPhone}
                    </a>
                  ) : null}
                  <Link href="/">
                    <Button variant="outline" size="sm">{tr.register}</Button>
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

  if (roomCode && building) {
    return <RoomDetailPage roomCode={`${building}-${roomCode}`} />;
  }
  if (building) {
    return <RoomListPage buildingName={building} />;
  }
  return <BuildingsPage />;
}
