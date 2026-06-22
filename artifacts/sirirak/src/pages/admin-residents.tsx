import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListResidents,
  useListTenants,
  useCreateResident,
  useUpdateResident,
  useDeleteResident,
  useListBuildings,
  getListResidentsQueryKey,
  type Resident,
  type ResidentVehicle,
  type ResidentEmergencyContact,
  type ResidentInput,
  type Roommate,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Search, Plus, Pencil, Trash2, Loader2, Users, Car, Phone, X, UserPlus, Download, MapPin, FileText, ExternalLink, File } from "lucide-react";
import { FileUpload } from "@/components/file-upload";

const VEHICLE_TYPES = ["รถยนต์", "รถจักรยานยนต์", "รถกระบะ", "อื่นๆ"];

type VehicleForm = ResidentVehicle;
type ContactForm = ResidentEmergencyContact;
type RoommateForm = { name: string; phone: string; notes: string };

function emptyVehicle(): VehicleForm {
  return { vehicleType: "รถยนต์", brand: "", model: "", color: "", licensePlate: "", licenseProvince: "" };
}
function emptyContact(): ContactForm {
  return { contactName: "", phone: "", phoneAlt: "", relation: "", notes: "" };
}
function emptyRoommate(): RoommateForm {
  return { name: "", phone: "", notes: "" };
}

/* ── Resident form modal ── */
function ResidentFormModal({
  editResident,
  buildingOptions,
  onClose,
  onSaved,
  prefill,
}: {
  editResident: Resident | null;
  buildingOptions: string[];
  onClose: () => void;
  onSaved: () => void;
  prefill?: Partial<ResidentInput>;
}) {
  const isEdit = !!editResident;
  const [firstName, setFirstName] = useState(editResident?.firstName ?? prefill?.firstName ?? "");
  const [lastName, setLastName] = useState(editResident?.lastName ?? prefill?.lastName ?? "");
  const [phone, setPhone] = useState(editResident?.phone ?? prefill?.phone ?? "");
  const [email, setEmail] = useState(editResident?.email ?? prefill?.email ?? "");
  const [building, setBuilding] = useState(editResident?.building ?? prefill?.building ?? buildingOptions[0] ?? "");
  const [roomNumber, setRoomNumber] = useState(editResident?.roomNumber ?? prefill?.roomNumber ?? "");
  const [moveInDate, setMoveInDate] = useState(editResident?.moveInDate ?? prefill?.moveInDate ?? "");
  const [contractEndDate, setContractEndDate] = useState(editResident?.contractEndDate ?? "");
  const [notes, setNotes] = useState(editResident?.notes ?? "");
  const [vehicles, setVehicles] = useState<VehicleForm[]>(editResident?.vehicles ?? []);
  const [contacts, setContacts] = useState<ContactForm[]>(editResident?.emergencyContacts ?? (prefill?.emergencyContacts as ContactForm[] | undefined) ?? []);
  const [roommates, setRoomates] = useState<RoommateForm[]>((editResident?.roommates as RoommateForm[] | undefined) ?? []);
  // Address
  const [addrHouseNumber, setAddrHouseNumber] = useState(editResident?.addressHouseNumber ?? prefill?.addressHouseNumber ?? "");
  const [addrMoo, setAddrMoo] = useState(editResident?.addressMoo ?? prefill?.addressMoo ?? "");
  const [addrSoi, setAddrSoi] = useState(editResident?.addressSoi ?? prefill?.addressSoi ?? "");
  const [addrRoad, setAddrRoad] = useState(editResident?.addressRoad ?? prefill?.addressRoad ?? "");
  const [addrSubdistrict, setAddrSubdistrict] = useState(editResident?.addressSubdistrict ?? prefill?.addressSubdistrict ?? "");
  const [addrDistrict, setAddrDistrict] = useState(editResident?.addressDistrict ?? prefill?.addressDistrict ?? "");
  const [addrProvince, setAddrProvince] = useState(editResident?.addressProvince ?? prefill?.addressProvince ?? "");
  const [addrPostalCode, setAddrPostalCode] = useState(editResident?.addressPostalCode ?? prefill?.addressPostalCode ?? "");
  // Documents
  const [idCardImagePath, setIdCardImagePath] = useState<string | null>(editResident?.idCardImagePath ?? null);
  const [houseRegImagePath, setHouseRegImagePath] = useState<string | null>(editResident?.houseRegistrationImagePath ?? null);
  const [docPaths, setDocPaths] = useState<string[]>((editResident?.documentPaths ?? (prefill?.documentPaths as string[] | undefined)) ?? []);
  const [error, setError] = useState<string | null>(null);

  const qc = useQueryClient();
  const createResident = useCreateResident();
  const updateResident = useUpdateResident();
  const isPending = createResident.isPending || updateResident.isPending;

  const updateVehicle = (i: number, patch: Partial<VehicleForm>) =>
    setVehicles((v) => v.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const updateContact = (i: number, patch: Partial<ContactForm>) =>
    setContacts((c) => c.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const updateRoommate = (i: number, patch: Partial<RoommateForm>) =>
    setRoomates((r) => r.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firstName.trim() || !lastName.trim()) { setError("กรุณากรอกชื่อและนามสกุล"); return; }
    if (!phone.trim()) { setError("กรุณากรอกเบอร์โทรศัพท์"); return; }
    if (!building.trim() || !roomNumber.trim()) { setError("กรุณาระบุอาคารและหมายเลขห้อง"); return; }
    if (!moveInDate) { setError("กรุณาระบุวันที่เข้าพัก"); return; }

    for (const v of vehicles) {
      if (!v.licensePlate.trim()) { setError("กรุณากรอกป้ายทะเบียนของยานพาหนะให้ครบ"); return; }
    }
    for (const c of contacts) {
      if (!c.contactName.trim() || !c.phone.trim()) { setError("กรุณากรอกชื่อและเบอร์โทรผู้ติดต่อฉุกเฉินให้ครบ"); return; }
    }

    for (const r of roommates) {
      if (!r.name.trim()) { setError("กรุณากรอกชื่อผู้ร่วมห้องให้ครบ"); return; }
    }

    const payload: ResidentInput = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      building: building.trim(),
      roomNumber: roomNumber.trim(),
      moveInDate,
      contractEndDate: contractEndDate || null,
      notes: notes.trim() || null,
      vehicles: vehicles.map((v) => ({
        vehicleType: v.vehicleType,
        brand: v.brand.trim(),
        model: v.model.trim(),
        color: v.color.trim(),
        licensePlate: v.licensePlate.trim(),
        licenseProvince: v.licenseProvince.trim(),
      })),
      emergencyContacts: contacts.map((c) => ({
        contactName: c.contactName.trim(),
        phone: c.phone.trim(),
        phoneAlt: c.phoneAlt?.trim() || null,
        relation: c.relation.trim(),
        notes: c.notes?.trim() || null,
      })),
      roommates: roommates.map((r) => ({
        name: r.name.trim(),
        phone: r.phone.trim(),
        notes: r.notes.trim() || null,
      })),
      addressHouseNumber: addrHouseNumber.trim() || null,
      addressMoo: addrMoo.trim() || null,
      addressSoi: addrSoi.trim() || null,
      addressRoad: addrRoad.trim() || null,
      addressSubdistrict: addrSubdistrict.trim() || null,
      addressDistrict: addrDistrict.trim() || null,
      addressProvince: addrProvince.trim() || null,
      addressPostalCode: addrPostalCode.trim() || null,
      idCardImagePath: idCardImagePath || null,
      houseRegistrationImagePath: houseRegImagePath || null,
      documentPaths: docPaths,
    };

    try {
      if (isEdit) {
        await updateResident.mutateAsync({ id: editResident!.id, data: payload });
      } else {
        await createResident.mutateAsync({ data: payload });
      }
      qc.invalidateQueries({ queryKey: getListResidentsQueryKey().slice(0, 1) });
      onSaved();
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "เกิดข้อผิดพลาด กรุณาลองใหม่";
      setError(msg);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "แก้ไขข้อมูลผู้พักอาศัย" : "เพิ่มผู้พักอาศัยใหม่"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 mt-2">
          {/* Personal info */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground">ข้อมูลส่วนตัว</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>ชื่อจริง <span className="text-destructive">*</span></Label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} data-testid="input-resident-firstname" />
              </div>
              <div className="space-y-1.5">
                <Label>นามสกุล <span className="text-destructive">*</span></Label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} data-testid="input-resident-lastname" />
              </div>
              <div className="space-y-1.5">
                <Label>เบอร์โทรศัพท์ <span className="text-destructive">*</span></Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-resident-phone" />
              </div>
              <div className="space-y-1.5">
                <Label>อีเมล</Label>
                <Input type="email" value={email ?? ""} onChange={(e) => setEmail(e.target.value)} data-testid="input-resident-email" />
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><MapPin className="w-4 h-4" />ที่อยู่ตามทะเบียนบ้าน</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">บ้านเลขที่</Label>
                <Input value={addrHouseNumber ?? ""} onChange={(e) => setAddrHouseNumber(e.target.value)} placeholder="เช่น 123/45" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">หมู่</Label>
                <Input value={addrMoo ?? ""} onChange={(e) => setAddrMoo(e.target.value)} placeholder="เช่น 5" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ซอย</Label>
                <Input value={addrSoi ?? ""} onChange={(e) => setAddrSoi(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ถนน</Label>
                <Input value={addrRoad ?? ""} onChange={(e) => setAddrRoad(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">ตำบล/แขวง</Label>
                <Input value={addrSubdistrict ?? ""} onChange={(e) => setAddrSubdistrict(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">อำเภอ/เขต</Label>
                <Input value={addrDistrict ?? ""} onChange={(e) => setAddrDistrict(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">จังหวัด</Label>
                <Input value={addrProvince ?? ""} onChange={(e) => setAddrProvince(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">รหัสไปรษณีย์</Label>
                <Input value={addrPostalCode ?? ""} onChange={(e) => setAddrPostalCode(e.target.value)} maxLength={5} placeholder="เช่น 90000" />
              </div>
            </div>
          </div>

          {/* Room info */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground">ข้อมูลห้องพัก</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>อาคาร <span className="text-destructive">*</span></Label>
                {buildingOptions.length > 0 ? (
                  <Select value={building} onValueChange={setBuilding}>
                    <SelectTrigger data-testid="select-resident-building"><SelectValue placeholder="เลือกอาคาร" /></SelectTrigger>
                    <SelectContent>
                      {buildingOptions.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="เช่น อาคาร A" />
                )}
              </div>
              <div className="space-y-1.5">
                <Label>หมายเลขห้อง <span className="text-destructive">*</span></Label>
                <Input value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} placeholder="เช่น 101" data-testid="input-resident-room" />
              </div>
              <div className="space-y-1.5">
                <Label>วันที่เข้าพัก <span className="text-destructive">*</span></Label>
                <Input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} data-testid="input-resident-movein" />
              </div>
              <div className="space-y-1.5">
                <Label>วันสิ้นสุดสัญญา</Label>
                <Input type="date" value={contractEndDate ?? ""} onChange={(e) => setContractEndDate(e.target.value)} data-testid="input-resident-contractend" />
              </div>
            </div>
          </div>

          {/* Vehicles */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Car className="w-4 h-4" />ยานพาหนะ</p>
              <Button type="button" size="sm" variant="outline" onClick={() => setVehicles((v) => [...v, emptyVehicle()])} data-testid="button-add-vehicle">
                <Plus className="w-3.5 h-3.5 mr-1" />เพิ่มยานพาหนะ
              </Button>
            </div>
            {vehicles.length === 0 && <p className="text-xs text-muted-foreground">ยังไม่มีข้อมูลยานพาหนะ</p>}
            {vehicles.map((v, i) => (
              <div key={i} className="rounded-lg border border-border p-3 space-y-3 relative">
                <button type="button" onClick={() => setVehicles((arr) => arr.filter((_, idx) => idx !== i))} className="absolute top-2 right-2 text-muted-foreground hover:text-destructive" aria-label="ลบยานพาหนะ">
                  <X className="w-4 h-4" />
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">ประเภท</Label>
                    <Select value={v.vehicleType} onValueChange={(val) => updateVehicle(i, { vehicleType: val })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {VEHICLE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">ป้ายทะเบียน <span className="text-destructive">*</span></Label>
                    <Input value={v.licensePlate} onChange={(e) => updateVehicle(i, { licensePlate: e.target.value })} data-testid={`input-vehicle-plate-${i}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">จังหวัดป้าย</Label>
                    <Input value={v.licenseProvince} onChange={(e) => updateVehicle(i, { licenseProvince: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">สี</Label>
                    <Input value={v.color} onChange={(e) => updateVehicle(i, { color: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">ยี่ห้อ</Label>
                    <Input value={v.brand} onChange={(e) => updateVehicle(i, { brand: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">รุ่น</Label>
                    <Input value={v.model} onChange={(e) => updateVehicle(i, { model: e.target.value })} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Emergency contacts */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Phone className="w-4 h-4" />ผู้ติดต่อฉุกเฉิน</p>
              <Button type="button" size="sm" variant="outline" onClick={() => setContacts((c) => [...c, emptyContact()])} data-testid="button-add-contact">
                <Plus className="w-3.5 h-3.5 mr-1" />เพิ่มผู้ติดต่อ
              </Button>
            </div>
            {contacts.length === 0 && <p className="text-xs text-muted-foreground">ยังไม่มีข้อมูลผู้ติดต่อฉุกเฉิน</p>}
            {contacts.map((c, i) => (
              <div key={i} className="rounded-lg border border-border p-3 space-y-3 relative">
                <button type="button" onClick={() => setContacts((arr) => arr.filter((_, idx) => idx !== i))} className="absolute top-2 right-2 text-muted-foreground hover:text-destructive" aria-label="ลบผู้ติดต่อ">
                  <X className="w-4 h-4" />
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">ชื่อผู้ติดต่อ <span className="text-destructive">*</span></Label>
                    <Input value={c.contactName} onChange={(e) => updateContact(i, { contactName: e.target.value })} data-testid={`input-contact-name-${i}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">ความสัมพันธ์</Label>
                    <Input value={c.relation} onChange={(e) => updateContact(i, { relation: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">เบอร์โทรศัพท์ <span className="text-destructive">*</span></Label>
                    <Input value={c.phone} onChange={(e) => updateContact(i, { phone: e.target.value })} data-testid={`input-contact-phone-${i}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">เบอร์สำรอง</Label>
                    <Input value={c.phoneAlt ?? ""} onChange={(e) => updateContact(i, { phoneAlt: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs">หมายเหตุ</Label>
                    <Input value={c.notes ?? ""} onChange={(e) => updateContact(i, { notes: e.target.value })} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Roommates */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><UserPlus className="w-4 h-4" />ผู้ร่วมห้อง</p>
              <Button type="button" size="sm" variant="outline" onClick={() => setRoomates((r) => [...r, emptyRoommate()])} data-testid="button-add-roommate">
                <Plus className="w-3.5 h-3.5 mr-1" />เพิ่มผู้ร่วมห้อง
              </Button>
            </div>
            {roommates.length === 0 && <p className="text-xs text-muted-foreground">ยังไม่มีข้อมูลผู้ร่วมห้อง</p>}
            {roommates.map((r, i) => (
              <div key={i} className="rounded-lg border border-border p-3 space-y-3 relative">
                <button type="button" onClick={() => setRoomates((arr) => arr.filter((_, idx) => idx !== i))} className="absolute top-2 right-2 text-muted-foreground hover:text-destructive" aria-label="ลบผู้ร่วมห้อง">
                  <X className="w-4 h-4" />
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">ชื่อ-นามสกุล <span className="text-destructive">*</span></Label>
                    <Input value={r.name} onChange={(e) => updateRoommate(i, { name: e.target.value })} placeholder="ชื่อผู้ร่วมห้อง" data-testid={`input-roommate-name-${i}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">เบอร์โทรศัพท์</Label>
                    <Input value={r.phone} onChange={(e) => updateRoommate(i, { phone: e.target.value })} placeholder="เบอร์โทร" data-testid={`input-roommate-phone-${i}`} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs">หมายเหตุ</Label>
                    <Input value={r.notes} onChange={(e) => updateRoommate(i, { notes: e.target.value })} placeholder="เช่น ความสัมพันธ์ หรือข้อมูลเพิ่มเติม" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Documents */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><FileText className="w-4 h-4" />เอกสารแนบ</p>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">สำเนาบัตรประชาชน</p>
                {idCardImagePath ? (
                  <div className="flex items-center gap-2">
                    <a href={`/api/storage/objects/${idCardImagePath}`} target="_blank" rel="noreferrer" className="flex-1 flex items-center gap-2 rounded-md border border-border px-3 py-2 bg-muted/50 hover:bg-muted text-sm text-primary transition-colors">
                      <File className="w-4 h-4 shrink-0" />สำเนาบัตรประชาชน<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                    </a>
                    <button type="button" onClick={() => setIdCardImagePath(null)} className="text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <FileUpload label="อัปโหลดสำเนาบัตรประชาชน" value={null} onUploadSuccess={(p) => setIdCardImagePath(p)} onRemove={() => setIdCardImagePath(null)} />
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2">สำเนาทะเบียนบ้าน</p>
                {houseRegImagePath ? (
                  <div className="flex items-center gap-2">
                    <a href={`/api/storage/objects/${houseRegImagePath}`} target="_blank" rel="noreferrer" className="flex-1 flex items-center gap-2 rounded-md border border-border px-3 py-2 bg-muted/50 hover:bg-muted text-sm text-primary transition-colors">
                      <File className="w-4 h-4 shrink-0" />สำเนาทะเบียนบ้าน<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                    </a>
                    <button type="button" onClick={() => setHouseRegImagePath(null)} className="text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <FileUpload label="อัปโหลดสำเนาทะเบียนบ้าน" value={null} onUploadSuccess={(p) => setHouseRegImagePath(p)} onRemove={() => setHouseRegImagePath(null)} />
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2">เอกสารอื่นๆ (สลิปค่าเช่า, พาสปอร์ต ฯลฯ)</p>
                {docPaths.map((path, i) => (
                  <div key={i} className="flex items-center gap-2 mb-2">
                    <a href={`/api/storage/objects/${path}`} target="_blank" rel="noreferrer" className="flex-1 flex items-center gap-2 rounded-md border border-border px-3 py-2 bg-muted/50 hover:bg-muted text-sm text-primary transition-colors">
                      <File className="w-4 h-4 shrink-0" />เอกสาร {i + 1}<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                    </a>
                    <button type="button" onClick={() => setDocPaths((p) => p.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                  </div>
                ))}
                <FileUpload label="อัปโหลดเอกสารเพิ่มเติม" value={null} onUploadSuccess={(p) => setDocPaths((prev) => [...prev, p])} onRemove={() => {}} />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>หมายเหตุเพิ่มเติม</Label>
            <Textarea rows={2} value={notes ?? ""} onChange={(e) => setNotes(e.target.value)} />
          </div>

          {error && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={isPending} data-testid="button-save-resident">
              {isPending ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />กำลังบันทึก...</> : (isEdit ? "บันทึกการแก้ไข" : "เพิ่มผู้พักอาศัย")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ── Delete confirmation ── */
function DeleteResidentConfirm({ resident, onClose, onDeleted }: {
  resident: Resident;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const qc = useQueryClient();
  const deleteResident = useDeleteResident();

  const handle = async () => {
    await deleteResident.mutateAsync({ id: resident.id });
    qc.invalidateQueries({ queryKey: getListResidentsQueryKey().slice(0, 1) });
    onDeleted();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>ลบผู้พักอาศัย?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          ต้องการลบ <strong>{resident.firstName} {resident.lastName}</strong> ออกจากระบบหรือไม่? ข้อมูลยานพาหนะและผู้ติดต่อฉุกเฉินจะถูกลบด้วย การลบไม่สามารถย้อนกลับได้
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
          <Button variant="destructive" onClick={handle} disabled={deleteResident.isPending} data-testid="button-confirm-delete-resident">
            {deleteResident.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "ยืนยันลบ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Detail modal ── */
function ResidentDetailModal({ resident, onClose }: { resident: Resident | null; onClose: () => void }) {
  if (!resident) return null;
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{resident.firstName} {resident.lastName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div><p className="text-xs text-muted-foreground">เบอร์โทรศัพท์</p><p className="text-foreground">{resident.phone}</p></div>
            <div><p className="text-xs text-muted-foreground">อีเมล</p><p className="text-foreground break-all">{resident.email || "-"}</p></div>
            <div><p className="text-xs text-muted-foreground">อาคาร / ห้อง</p><p className="text-foreground">{resident.building} / {resident.roomNumber}</p></div>
            <div><p className="text-xs text-muted-foreground">วันที่เข้าพัก</p><p className="text-foreground">{resident.moveInDate}</p></div>
            <div><p className="text-xs text-muted-foreground">วันสิ้นสุดสัญญา</p><p className="text-foreground">{resident.contractEndDate || "-"}</p></div>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><Car className="w-3.5 h-3.5" />ยานพาหนะ ({resident.vehicles.length})</p>
            {resident.vehicles.length === 0 ? <p className="text-muted-foreground text-xs">ไม่มี</p> : (
              <div className="space-y-2">
                {resident.vehicles.map((v, i) => (
                  <div key={i} className="rounded-lg border border-border p-2.5">
                    <p className="font-medium text-foreground">{v.licensePlate} <span className="text-muted-foreground font-normal">({v.licenseProvince})</span></p>
                    <p className="text-xs text-muted-foreground">{v.vehicleType} · {v.brand} {v.model} · {v.color}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />ผู้ติดต่อฉุกเฉิน ({resident.emergencyContacts.length})</p>
            {resident.emergencyContacts.length === 0 ? <p className="text-muted-foreground text-xs">ไม่มี</p> : (
              <div className="space-y-2">
                {resident.emergencyContacts.map((c, i) => (
                  <div key={i} className="rounded-lg border border-border p-2.5">
                    <p className="font-medium text-foreground">{c.contactName} <span className="text-muted-foreground font-normal">({c.relation})</span></p>
                    <p className="text-xs text-muted-foreground">{c.phone}{c.phoneAlt ? ` · ${c.phoneAlt}` : ""}</p>
                    {c.notes && <p className="text-xs text-muted-foreground mt-0.5">{c.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" />ผู้ร่วมห้อง ({(resident.roommates ?? []).length})</p>
            {(resident.roommates ?? []).length === 0 ? <p className="text-muted-foreground text-xs">ไม่มี</p> : (
              <div className="space-y-2">
                {(resident.roommates ?? []).map((r: Roommate, i: number) => (
                  <div key={i} className="rounded-lg border border-border p-2.5">
                    <p className="font-medium text-foreground">{r.name}</p>
                    {r.phone && <p className="text-xs text-muted-foreground">{r.phone}</p>}
                    {r.notes && <p className="text-xs text-muted-foreground mt-0.5">{r.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {(resident.addressHouseNumber || resident.addressDistrict || resident.addressProvince) && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />ที่อยู่</p>
              <div className="rounded-lg border border-border p-2.5">
                <p className="text-foreground text-sm">
                  {[resident.addressHouseNumber, resident.addressMoo && `หมู่ ${resident.addressMoo}`, resident.addressSoi && `ซ.${resident.addressSoi}`, resident.addressRoad && `ถ.${resident.addressRoad}`].filter(Boolean).join(" ")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {[resident.addressSubdistrict && `ต.${resident.addressSubdistrict}`, resident.addressDistrict && `อ.${resident.addressDistrict}`, resident.addressProvince, resident.addressPostalCode].filter(Boolean).join(" ")}
                </p>
              </div>
            </div>
          )}

          {(resident.idCardImagePath || resident.houseRegistrationImagePath || (resident.documentPaths ?? []).length > 0) && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />เอกสารแนบ</p>
              <div className="space-y-2">
                {resident.idCardImagePath && (
                  <a href={`/api/storage/objects/${resident.idCardImagePath}`} target="_blank" rel="noreferrer"
                     className="flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 hover:bg-muted/50 transition-colors text-sm text-primary">
                    <File className="w-4 h-4 shrink-0" />สำเนาบัตรประชาชน<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                  </a>
                )}
                {resident.houseRegistrationImagePath && (
                  <a href={`/api/storage/objects/${resident.houseRegistrationImagePath}`} target="_blank" rel="noreferrer"
                     className="flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 hover:bg-muted/50 transition-colors text-sm text-primary">
                    <File className="w-4 h-4 shrink-0" />สำเนาทะเบียนบ้าน<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                  </a>
                )}
                {(resident.documentPaths ?? []).map((path: string, i: number) => (
                  <a key={i} href={`/api/storage/objects/${path}`} target="_blank" rel="noreferrer"
                     className="flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 hover:bg-muted/50 transition-colors text-sm text-primary">
                    <File className="w-4 h-4 shrink-0" />เอกสาร {i + 1}<ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {resident.notes && (
            <div>
              <p className="text-xs text-muted-foreground">หมายเหตุ</p>
              <p className="text-foreground whitespace-pre-wrap">{resident.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Import confirmed tenants modal ── */
function ImportTenantsModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const qc = useQueryClient();
  const createResident = useCreateResident();
  const [importing, setImporting] = useState<number | null>(null);
  const [imported, setImported] = useState<Set<number>>(new Set());

  const { data, isLoading } = useListTenants({ status: "confirmed", limit: 100 });
  const tenants = data?.tenants ?? [];

  const handleImport = async (t: (typeof tenants)[number]) => {
    setImporting(t.id);
    try {
      await createResident.mutateAsync({
        data: {
          firstName: t.firstName,
          lastName: t.lastName,
          phone: t.phone,
          email: t.email ?? null,
          building: t.building,
          roomNumber: t.roomNumber,
          moveInDate: t.moveInDate,
          contractEndDate: null,
          notes: null,
          vehicles: [],
          emergencyContacts: t.emergencyContactName
            ? [{ contactName: t.emergencyContactName, phone: t.emergencyContactPhone, phoneAlt: null, relation: t.emergencyContactRelation, notes: null }]
            : [],
          roommates: [],
          addressHouseNumber: t.addressHouseNumber ?? null,
          addressMoo: t.addressMoo ?? null,
          addressSoi: t.addressSoi ?? null,
          addressRoad: t.addressRoad ?? null,
          addressSubdistrict: t.addressSubdistrict ?? null,
          addressDistrict: t.addressDistrict ?? null,
          addressProvince: t.addressProvince ?? null,
          addressPostalCode: t.addressPostalCode ?? null,
          idCardImagePath: t.idCardImagePath ?? null,
          houseRegistrationImagePath: t.houseRegistrationImagePath ?? null,
          documentPaths: [t.passportImagePath, t.depositSlipPath, t.rentSlipPath, t.carRegistrationImagePath, t.motorcycleRegistrationImagePath].filter((p): p is string => !!p),
        },
      });
      setImported((prev) => new Set([...prev, t.id]));
      qc.invalidateQueries({ queryKey: getListResidentsQueryKey().slice(0, 1) });
      onImported();
    } catch { /* ignore */ } finally {
      setImporting(null);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            นำเข้าจากผู้ลงทะเบียน (ยืนยันแล้ว)
          </DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="space-y-2 py-4">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : tenants.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">ไม่มีผู้เช่าที่ได้รับการยืนยันในระบบ</p>
          </div>
        ) : (
          <div className="space-y-2 mt-2">
            <p className="text-xs text-muted-foreground mb-3">
              รายชื่อผู้ที่ลงทะเบียนและได้รับการยืนยันแล้ว — คลิก "นำเข้า" เพื่อเพิ่มเป็นผู้พักอาศัย
            </p>
            {tenants.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground text-sm truncate">{t.prefix}{t.firstName} {t.lastName}</p>
                  <p className="text-xs text-muted-foreground">{t.building} / {t.roomNumber} · {t.phone}</p>
                </div>
                <Button
                  size="sm"
                  variant={imported.has(t.id) ? "outline" : "default"}
                  disabled={importing === t.id || imported.has(t.id)}
                  onClick={() => handleImport(t)}
                  data-testid={`button-import-tenant-${t.id}`}
                  className="shrink-0"
                >
                  {importing === t.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : imported.has(t.id) ? "นำเข้าแล้ว" : "นำเข้า"}
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end mt-4">
          <Button variant="outline" onClick={onClose}>ปิด</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Building occupancy overview ── */
function BuildingOccupancyOverview() {
  const { data: buildingList = [] } = useListBuildings();
  const { data: allResidents = [], isLoading } = useListResidents();

  type ResidentItem = (typeof allResidents)[number];
  const byBuilding: Record<string, ResidentItem[]> = {};
  for (const r of allResidents) {
    (byBuilding[r.building] ??= []).push(r);
  }
  for (const b of Object.keys(byBuilding)) {
    byBuilding[b]!.sort((a, z) => a.roomNumber.localeCompare(z.roomNumber, undefined, { numeric: true }));
  }

  const buildingNames: string[] = buildingList.length > 0
    ? buildingList.map((b) => b.displayName)
    : [...new Set(allResidents.map((r) => r.building))].sort();

  if (!isLoading && buildingNames.length === 0) return null;

  return (
    <div className="mt-8 pt-6 border-t border-border">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">ภาพรวมการพักอาศัยตามอาคาร</h3>
        <span className="text-xs text-muted-foreground">(แสดงผลอย่างเดียว)</span>
      </div>
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 w-full rounded-lg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {buildingNames.map((name) => {
            const residents = byBuilding[name] ?? [];
            return (
              <div key={name} className="rounded-lg border border-border overflow-hidden">
                <div className="bg-primary/10 px-4 py-3 border-b border-border flex items-center justify-between">
                  <p className="font-semibold text-foreground text-sm">ตึก {name}</p>
                  <span className="text-xs bg-primary/15 text-primary px-2 py-0.5 rounded-full font-medium">
                    {residents.length} ห้อง
                  </span>
                </div>
                {residents.length === 0 ? (
                  <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                    <Users className="w-7 h-7 mx-auto mb-2 opacity-25" />
                    ไม่มีผู้พักอาศัย
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {residents.map((r) => (
                      <div key={r.id} className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-mono bg-muted text-muted-foreground px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                            ห้อง {r.roomNumber}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground leading-snug">
                              {r.firstName} {r.lastName}
                            </p>
                            {(r.roommates ?? []).length > 0 && (
                              <div className="mt-1 space-y-0.5">
                                {(r.roommates ?? []).map((rm: Roommate, i: number) => (
                                  <p key={i} className="text-xs text-muted-foreground flex items-center gap-1">
                                    <UserPlus className="w-3 h-3 shrink-0" />
                                    {rm.name}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Main section ── */
export function AdminResidentsSection() {
  const [search, setSearch] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editResident, setEditResident] = useState<Resident | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Resident | null>(null);
  const [detail, setDetail] = useState<Resident | null>(null);

  const { data: buildings } = useListBuildings();
  const buildingOptions = (buildings ?? []).map((b) => b.displayName);

  const params = {
    search: search || undefined,
    building: buildingFilter !== "all" ? buildingFilter : undefined,
  };
  const { data: residents, isLoading } = useListResidents(params, {
    query: { queryKey: getListResidentsQueryKey(params) },
  });

  const list = residents ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่อ, เบอร์โทร, อีเมล, ป้ายทะเบียน, ห้อง..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-resident-search"
          />
        </div>
        <Select value={buildingFilter} onValueChange={setBuildingFilter}>
          <SelectTrigger className="w-full sm:w-44" data-testid="select-resident-building-filter">
            <SelectValue placeholder="กรองอาคาร" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกอาคาร</SelectItem>
            {buildingOptions.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setShowImport(true)} data-testid="button-import-tenants">
          <Download className="w-4 h-4 mr-1" />นำเข้าจากผู้ลงทะเบียน
        </Button>
        <Button onClick={() => setShowAdd(true)} data-testid="button-add-resident">
          <Plus className="w-4 h-4 mr-1" />เพิ่มผู้พักอาศัย
        </Button>
      </div>

      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted border-b border-border">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">ชื่อ-นามสกุล</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">เบอร์โทรศัพท์</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">อาคาร / ห้อง</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">ยานพาหนะ</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    <td colSpan={5} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td>
                  </tr>
                ))
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    ไม่พบข้อมูลผู้พักอาศัย
                  </td>
                </tr>
              ) : (
                list.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors cursor-pointer"
                    data-testid={`row-resident-${r.id}`}
                    onClick={() => setDetail(r)}
                  >
                    <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                      <div>{r.firstName} {r.lastName}</div>
                      <div className="text-xs text-muted-foreground sm:hidden">{r.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell whitespace-nowrap">{r.phone}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell whitespace-nowrap">{r.building} / {r.roomNumber}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell whitespace-nowrap">
                      {r.vehicles.length > 0 ? r.vehicles.map((v) => v.licensePlate).join(", ") : "-"}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="outline" className="h-8 w-8 shrink-0" title="แก้ไข" onClick={() => setEditResident(r)} data-testid={`button-edit-resident-${r.id}`}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="destructive" className="h-8 w-8 shrink-0" title="ลบ" onClick={() => setDeleteTarget(r)} data-testid={`button-delete-resident-${r.id}`}>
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
      </div>

      {showAdd && (
        <ResidentFormModal
          editResident={null}
          buildingOptions={buildingOptions}
          onClose={() => setShowAdd(false)}
          onSaved={() => setShowAdd(false)}
        />
      )}
      {editResident && (
        <ResidentFormModal
          editResident={editResident}
          buildingOptions={buildingOptions}
          onClose={() => setEditResident(null)}
          onSaved={() => setEditResident(null)}
        />
      )}
      {deleteTarget && (
        <DeleteResidentConfirm
          resident={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => setDeleteTarget(null)}
        />
      )}
      {showImport && (
        <ImportTenantsModal
          onClose={() => setShowImport(false)}
          onImported={() => {}}
        />
      )}
      <ResidentDetailModal resident={detail} onClose={() => setDetail(null)} />

      <BuildingOccupancyOverview />
    </div>
  );
}
