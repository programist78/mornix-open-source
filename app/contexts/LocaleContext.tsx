import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { i18n } from "@/const/translations";
import localeService from "@/services/locales";

interface LocaleContextType {
  locale: string;
  setLocale: (locale: string) => Promise<void>;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

interface LocaleProviderProps {
  children: ReactNode;
}

export function LocaleProvider({ children }: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<string>("en");

  useEffect(() => {
    // Initialize locale on mount
    const initLocale = async () => {
      const initialLocale = await localeService.initializeLocale();
      setLocaleState(initialLocale);
    };

    initLocale();
  }, []);

  const setLocale = async (newLocale: string) => {
    await localeService.set(newLocale);
    setLocaleState(newLocale);
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (context === undefined) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return context;
}
