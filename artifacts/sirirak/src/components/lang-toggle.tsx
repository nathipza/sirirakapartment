import { useLang } from "@/contexts/LanguageContext";

interface LangToggleProps {
  variant?: "light" | "dark";
  className?: string;
}

export function LangToggle({ variant = "light", className = "" }: LangToggleProps) {
  const { lang, toggleLang } = useLang();

  const base =
    variant === "dark"
      ? "flex items-center rounded-full overflow-hidden shadow border border-white/30 backdrop-blur-sm"
      : "flex items-center rounded-full overflow-hidden shadow border border-slate-200 backdrop-blur-sm bg-white/80";

  const activeStyle =
    variant === "dark"
      ? "bg-white/30 text-white"
      : "bg-white text-slate-800";

  const inactiveStyle =
    variant === "dark"
      ? "bg-transparent text-white/60 hover:bg-white/10"
      : "bg-transparent text-slate-400 hover:bg-white/60";

  return (
    <button
      onClick={toggleLang}
      aria-label={lang === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
      data-testid="button-lang-toggle"
      className={`${base} ${className}`}
    >
      <span
        className={`px-2 py-1 text-base leading-none transition-colors ${
          lang === "th" ? activeStyle : inactiveStyle
        }`}
      >
        🇹🇭
      </span>
      <span className={variant === "dark" ? "w-px h-4 bg-white/30" : "w-px h-4 bg-slate-200"} />
      <span
        className={`px-2 py-1 text-base leading-none transition-colors ${
          lang === "en" ? activeStyle : inactiveStyle
        }`}
      >
        🇬🇧
      </span>
    </button>
  );
}
