import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetSettings,
  useUpdateSettings,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Check } from "lucide-react";

export function AdminSettingsSection() {
  const qc = useQueryClient();
  const { data: settings, isLoading } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });
  const updateSettings = useUpdateSettings();

  const [contactPersons, setContactPersons] = useState("");
  const [contactPhones, setContactPhones] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [taxiUrl, setTaxiUrl] = useState("");
  const [taxiLabel, setTaxiLabel] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setContactPersons(settings.contactPersons ?? "");
      setContactPhones(settings.contactPhones ?? "");
      setContactEmail(settings.contactEmail ?? "");
      setTaxiUrl(settings.taxiUrl ?? "");
      setTaxiLabel(settings.taxiLabel ?? "");
    }
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    try {
      await updateSettings.mutateAsync({
        data: {
          contactPersons: contactPersons.trim(),
          contactPhones: contactPhones.trim(),
          contactEmail: contactEmail.trim(),
          taxiUrl: taxiUrl.trim(),
          taxiLabel: taxiLabel.trim(),
        },
      });
      qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "เกิดข้อผิดพลาด กรุณาลองใหม่";
      setError(msg);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      <div className="space-y-4">
        <p className="text-sm font-semibold text-foreground">ข้อมูลติดต่อ</p>
        <div className="space-y-1.5">
          <Label>ชื่อผู้ดูแล</Label>
          <Input
            value={contactPersons}
            onChange={(e) => setContactPersons(e.target.value)}
            placeholder="เช่น คุณเบส, คุณนพ"
            data-testid="input-settings-persons"
          />
        </div>
        <div className="space-y-1.5">
          <Label>เบอร์โทรศัพท์</Label>
          <Input
            value={contactPhones}
            onChange={(e) => setContactPhones(e.target.value)}
            placeholder="เช่น 093-5847570 (คุณเบส) | 082-8253916 (คุณนพ)"
            data-testid="input-settings-phones"
          />
          <p className="text-xs text-muted-foreground">คั่นแต่ละเบอร์ด้วยเครื่องหมาย | เพื่อแสดงเป็นรายการแยกกัน</p>
        </div>
        <div className="space-y-1.5">
          <Label>อีเมล</Label>
          <Input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="เช่น sirirakapartment.songkhla@gmail.com"
            data-testid="input-settings-email"
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-border pt-6">
        <p className="text-sm font-semibold text-foreground">บริการเรียกแท็กซี่</p>
        <div className="space-y-1.5">
          <Label>ข้อความปุ่มเรียกแท็กซี่</Label>
          <Input
            value={taxiLabel}
            onChange={(e) => setTaxiLabel(e.target.value)}
            placeholder="เช่น เรียกแท็กซี่บริการผู้พักอาศัย"
            data-testid="input-settings-taxi-label"
          />
        </div>
        <div className="space-y-1.5">
          <Label>ลิงก์พาร์ตเนอร์แท็กซี่ (URL)</Label>
          <Input
            type="url"
            value={taxiUrl}
            onChange={(e) => setTaxiUrl(e.target.value)}
            placeholder="https://..."
            data-testid="input-settings-taxi-url"
          />
          <p className="text-xs text-muted-foreground">หากเว้นว่าง ปุ่มเรียกแท็กซี่บนหน้าแรกจะถูกปิดใช้งาน</p>
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={updateSettings.isPending} data-testid="button-save-settings">
          {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" />กำลังบันทึก...</> : "บันทึกการตั้งค่า"}
        </Button>
        {saved && (
          <span className="text-sm text-green-600 flex items-center gap-1">
            <Check className="w-4 h-4" />บันทึกแล้ว
          </span>
        )}
      </div>
    </form>
  );
}
