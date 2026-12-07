'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LOCALE_COOKIE, localizeHref, type Locale } from '@/lib/i18n/config';
import { getDictionary, type Dictionary } from '@/lib/i18n/dictionaries';

interface LanguageContextValue {
  locale: Locale;
  dict: Dictionary;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  localizePath: (href: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  dict: getDictionary('en'),
  setLocale: () => {},
  toggleLocale: () => {},
  localizePath: (href: string) => href,
});

function writeLocaleCookie(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
}

export function LanguageProvider({
  initialLocale,
  routeAware = true,
  children,
}: {
  initialLocale: Locale;
  routeAware?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    setLocaleState(initialLocale);
    document.documentElement.lang = initialLocale === 'zh' ? 'zh-CN' : 'en';
  }, [initialLocale]);

  const localizePath = useCallback(
    (href: string) => (routeAware ? localizeHref(href, locale) : href),
    [locale, routeAware],
  );

  const setLocale = useCallback(
    (next: Locale) => {
      writeLocaleCookie(next);
      setLocaleState(next);

      if (!routeAware) {
        return;
      }

      const currentPath = pathname || '/';
      const targetPath = localizeHref(currentPath, next);

      let cleanQuery = '';
      if (typeof window !== 'undefined' && window.location.search) {
        const params = new URLSearchParams(window.location.search);
        params.delete('lang');
        const qs = params.toString();
        cleanQuery = qs ? `?${qs}` : '';
      }

      if (targetPath !== currentPath) {
        router.push(`${targetPath}${cleanQuery}`);
      } else {
        router.refresh();
      }
    },
    [pathname, routeAware, router],
  );

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'zh' ? 'en' : 'zh');
  }, [locale, setLocale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      dict: getDictionary(locale),
      setLocale,
      toggleLocale,
      localizePath,
    }),
    [locale, setLocale, toggleLocale, localizePath],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  return useContext(LanguageContext);
}
