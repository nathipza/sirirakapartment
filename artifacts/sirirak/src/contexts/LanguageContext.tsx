import { createContext, useContext, useState } from "react";

export type Lang = "th" | "en";

interface LanguageContextValue {
  lang: Lang;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "th",
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem("sirirak_lang") as Lang) || "th";
    } catch {
      return "th";
    }
  });

  const toggleLang = () => {
    setLang((prev) => {
      const next: Lang = prev === "th" ? "en" : "th";
      try {
        localStorage.setItem("sirirak_lang", next);
      } catch {}
      return next;
    });
  };

  return (
    <LanguageContext.Provider value={{ lang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
