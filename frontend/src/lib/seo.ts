import type { SiteSettings } from '@/lib/types';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  gscVerificationCode: '',
  gscHtmlFileName: '',
  gscHtmlFileContent: '',
  bingVerificationCode: '',
  indexNowKey: '',
  gaMeasurementId: '',
  adsenseClientId: '',
  adsenseEnabled: false,
  adsenseAutoAds: true,
  adsenseSlotHomeTop: '',
  adsenseSlotCategoryTop: '',
  adsenseSlotGameBottom: '',
  adsenseSlotGameSidebar: '',
  adsTxtCustomLines: '',
  contactEmail: 'support@playdock.top',
};

export function getExplicitLangParam(langParam?: string | null): 'zh' | 'en' | null {
  if (!langParam) return null;
  const v = langParam.trim().toLowerCase();
  if (v === 'zh' || v.startsWith('zh-')) return 'zh';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  return null;
}

export function buildBilingualAlternates(
  pathname: string,
  explicitLang?: string | null,
): {
  canonical: string;
  languages: Record<string, string>;
} {
  const siteUrl = getSiteUrl();
  const cleanPath = pathname === '/' ? '' : pathname.startsWith('/') ? pathname : `/${pathname}`;
  const enUrl = cleanPath ? `${siteUrl}${cleanPath}` : siteUrl;
  // Next.js 15 resolveUrl strips query strings when pathname === '/', so the Chinese homepage uses /zh
  const zhUrl = cleanPath
    ? `${siteUrl}${cleanPath}${cleanPath.includes('?') ? '&' : '?'}lang=zh`
    : `${siteUrl}/zh`;

  const parsedLang = getExplicitLangParam(explicitLang);

  return {
    canonical: parsedLang === 'zh' ? zhUrl : enUrl,
    languages: {
      en: enUrl,
      'zh-CN': zhUrl,
      'x-default': enUrl,
    },
  };
}

export function absoluteMediaUrl(url: string, siteUrl = getSiteUrl()): string {
  if (!url) return `${siteUrl}/opengraph-image`;
  return url.startsWith('http://') || url.startsWith('https://') ? url : `${siteUrl}${url}`;
}

export async function fetchSiteSettingsServer(): Promise<SiteSettings> {
  try {
    const res = await fetch(`${getApiInternalUrl()}/api/site-settings`, {
      cache: 'no-store',
    });
    if (!res.ok) return DEFAULT_SITE_SETTINGS;
    const data = (await res.json()) as Partial<SiteSettings>;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...data,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}
