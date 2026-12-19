import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "./translations";

const STORAGE_KEY = "soilMonitorLang";
const LanguageContext = createContext(null);

function readInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "vi" || saved === "en") return saved;
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return "vi";
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang);

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === "en" ? "en" : "vi";
    setLangState(normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(
    (key) => translations[lang]?.[key] ?? translations.en?.[key] ?? key,
    [lang]
  );

  const tx = useCallback(
    (viText, enText) => (lang === "en" ? enText : viText),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, t, tx }),
    [lang, setLang, t, tx]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: "vi",
      setLang: () => {},
      t: (key) => translations.vi?.[key] ?? key,
      tx: (viText) => viText,
    };
  }
  return ctx;
}
