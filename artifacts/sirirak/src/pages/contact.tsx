import { useGetSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { ArrowLeft, Phone, Mail, User, BedDouble } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Contact() {
  const { data: settings, isLoading } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });

  const phones = (settings?.contactPhones ?? "")
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-dots">
      <header className="bg-primary text-primary-foreground py-4 px-4 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href="/">
            <button className="p-1.5 rounded-full hover:bg-white/20 transition-colors" aria-label="กลับหน้าหลัก">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1 className="text-lg font-semibold">ติดต่อผู้ดูแลที่พัก</h1>
            <p className="text-xs text-primary-foreground/70">หอพักศิริรักษ์ สงขลา</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <p className="text-sm text-muted-foreground mb-6">
          หากมีข้อสงสัยหรือต้องการสอบถามข้อมูลเพิ่มเติม สามารถติดต่อผู้ดูแลได้ตามช่องทางด้านล่าง
        </p>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : (
          <div className="space-y-4">
            {settings?.contactPersons && (
              <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-5">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">ผู้ดูแล</p>
                  <p className="text-foreground font-medium">{settings.contactPersons}</p>
                </div>
              </div>
            )}

            {phones.length > 0 && (
              <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-5">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground mb-0.5">เบอร์โทรศัพท์</p>
                  {phones.map((phone, i) => {
                    const tel = phone.replace(/[^0-9+]/g, "");
                    return (
                      <a
                        key={i}
                        href={`tel:${tel}`}
                        className="block text-primary hover:underline font-medium"
                      >
                        {phone}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {settings?.contactEmail && (
              <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-5">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">อีเมล</p>
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="text-primary hover:underline font-medium break-all"
                  >
                    {settings.contactEmail}
                  </a>
                </div>
              </div>
            )}

            <Link href="/rooms">
              <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 hover:border-primary/40 transition-colors cursor-pointer">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <BedDouble className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-foreground font-medium">ดูตัวอย่างห้องพัก</p>
                  <p className="text-xs text-muted-foreground">ชมห้องพักว่างทั้งหมดของเรา</p>
                </div>
              </div>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
