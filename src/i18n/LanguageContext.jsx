import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from './translations';

const STORAGE_KEY = 'kenabecha_lang';
const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
    document.body.style.fontFamily =
      language === 'bn'
        ? "'Noto Sans Bengali', system-ui, -apple-system, sans-serif"
        : '';
  }, [language]);

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang === 'bn' ? 'bn' : 'en');
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'bn' ? 'en' : 'bn'));
  }, []);

  const t = useCallback(
    (key, fallback) => {
      const dict = translations[language] || translations.en;
      return dict[key] ?? translations.en[key] ?? fallback ?? key;
    },
    [language]
  );

  const formatNumber = useCallback(
    (val) => {
      const locale = language === 'bn' ? 'bn-BD' : 'en-US';
      return new Intl.NumberFormat(locale).format(Number(val || 0));
    },
    [language]
  );

  const formatCurrency = useCallback(
    (val) => `৳${formatNumber(val)}`,
    [formatNumber]
  );

  const value = useMemo(
    () => ({
      language,
      isBangla: language === 'bn',
      setLanguage,
      toggleLanguage,
      t,
      formatNumber,
      formatCurrency,
    }),
    [language, setLanguage, toggleLanguage, t, formatNumber, formatCurrency]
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
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
