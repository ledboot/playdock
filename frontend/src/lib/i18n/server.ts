import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE, normalizeLocale, parseAcceptLanguage, type Locale } from './config';

export async function getRequestLocale(explicitLang?: string | null): Promise<Locale> {
  const fromParam = normalizeLocale(explicitLang);
  if (fromParam) return fromParam;

  const headerStore = await headers();
  const fromMiddleware = normalizeLocale(headerStore.get('x-playdock-lang'));
  if (fromMiddleware) return fromMiddleware;

  const cookieStore = await cookies();
  const fromCookie = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  if (fromCookie) return fromCookie;

  return parseAcceptLanguage(headerStore.get('accept-language'));
}

export async function getRequestPathname(): Promise<string | null> {
  const headerStore = await headers();
  return headerStore.get('x-playdock-pathname');
}

export function getSiteUrl(): string {
  const siteUrlKey = 'NEXT_PUBLIC_SITE_URL';
  return (process.env[siteUrlKey] || 'https://playdock.top').replace(/\/+$/, '');
}

export function getApiInternalUrl(): string {
  return (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8095').replace(/\/+$/, '');
}
