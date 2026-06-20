import { useGetSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { ArrowLeft, Phone, Mail, User } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useLang } from "@/contexts/LanguageContext";

const T = {
  th: {
    lang_switch: "EN",
    back_home: "กลับหน้าหลัก",
    header_title: "ติดต่อผู้ดูแลที่พัก",
    header_sub: "หอพักศิริรักษ์ สงขลา",
    intro: "หากมีข้อสงสัยหรือต้องการสอบถามข้อมูลเพิ่มเติม สามารถติดต่อผู้ดูแลได้ตามช่องทางด้านล่าง",
    label_manager: "ผู้ดูแล",
    label_phone: "เบอร์โทรศัพท์",
    label_email: "อีเมล",
  },
  en: {
    lang_switch: "ไทย",
    back_home: "Back to Home",
    header_title: "Contact Manager",
    header_sub: "Sirirak Apartment Songkhla",
    intro: "If you have any questions or need more information, please contact the manager through the channels below.",
    label_manager: "Manager",
    label_phone: "Phone",
    label_email: "Email",
  },
} as const;

export default function Contact() {
  const { data: settings, isLoading } = useGetSettings({
    query: { queryKey: getGetSettingsQueryKey() },
  });
  const { lang, toggleLang } = useLang();
  const tr = T[lang];

  const phones = (settings?.contactPhones ?? "")
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);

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

      <main className="max-w-2xl mx-auto px-4 py-8">
        <p className="text-sm text-muted-foreground mb-6">{tr.intro}</p>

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
                  <p className="text-xs text-muted-foreground mb-0.5">{tr.label_manager}</p>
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
                  <p className="text-xs text-muted-foreground mb-0.5">{tr.label_phone}</p>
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
                  <p className="text-xs text-muted-foreground mb-0.5">{tr.label_email}</p>
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="text-primary hover:underline font-medium break-all"
                  >
                    {settings.contactEmail}
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
