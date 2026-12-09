import {createContext, useContext, useState, type ReactNode} from 'react';
import {translations, type Locale, type TranslationCatalog} from './translations';

const LOCALE_STORAGE_KEY = 'clms.locale';

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationCatalog;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in constrained test/sandbox environments.
  }
  return 'en';
}

/** Provides the active UI language (`en` by default, `vi` optional) across the app. */
export function I18nProvider({children}: {children: ReactNode}) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage persistence failures.
    }
  };

  return (
    <I18nContext.Provider value={{locale, setLocale, t: translations[locale]}}>
      {children}
    </I18nContext.Provider>
  );
}

/** Returns the active locale, setter, and typed translation catalog. */
export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('I18nProvider is required');
  }
  return context;
}

/** Returns the active locale and catalog, falling back to English if rendered standalone. */
export function useOptionalI18n(): {locale: Locale; t: TranslationCatalog} {
  const context = useContext(I18nContext);
  return context ?? {locale: 'en', t: translations.en};
}

/** Compact EN | VI pill switcher for header bars. */
export function LanguageSwitch() {
  const {locale, setLocale} = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label="Language switch">
      <button
        type="button"
        aria-pressed={locale === 'en'}
        onClick={() => setLocale('en')}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={locale === 'vi'}
        onClick={() => setLocale('vi')}
      >
        VI
      </button>
    </div>
  );
}
