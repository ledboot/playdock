import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE, normalizeLocale, parseAcceptLanguage, type Locale } from './config';

export async function getRequestLocale(explicitLang?: string | null): Promise<Locale> {
  const fromParam = normalizeLocale(explicitLang);
  if (fromParam) return fromParam;

  const cookieStore = await cookies();
  const fromCookie = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  if (fromCookie) return fromCookie;

  const headerStore = await headers();
  return parseAcceptLanguage(headerStore.get('accept-language'));
}

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3100').replace(/\/+$/, '');
}

export function getApiInternalUrl(): string {
  return (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8095').replace(/\/+$/, '');
}
