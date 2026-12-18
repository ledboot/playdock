import type { Category, Game, SiteSettings } from '@/lib/types';
import { localizeHref, stripLocalePrefix, type Locale } from '@/lib/i18n/config';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';

export const PORTAL_REVALIDATE_SECONDS = 3600;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  gscVerificationCode: '',
  gscHtmlFileName: '',
  gscHtmlFileContent: '',
  bingVerificationCode: '',
  indexNowKey: '',
  gtmContainerId: '',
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

export function getExplicitLangParam(langParam?: string | null): Locale | null {
  if (!langParam) return null;
  const v = langParam.trim().toLowerCase();
  if (v === 'zh' || v.startsWith('zh-')) return 'zh';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  return null;
}

export function buildBilingualAlternates(
  pathname: string,
  locale?: string | null,
): {
  canonical: string;
  languages: Record<string, string>;
} {
  const siteUrl = getSiteUrl();
  const basePath = stripLocalePrefix(pathname);
  const enPath = localizeHref(basePath, 'en');
  const zhPath = localizeHref(basePath, 'zh');

  const enUrl = enPath === '/' ? siteUrl : `${siteUrl}${enPath}`;
  const zhUrl = `${siteUrl}${zhPath}`;
  const parsedLocale = getExplicitLangParam(locale);

  return {
    canonical: parsedLocale === 'zh' ? zhUrl : enUrl,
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

export class FetchHttpError extends Error {
  public readonly status: number;

  constructor(url: string, status: number) {
    super(`Request failed (${status}) for ${url}`);
    this.status = status;
  }
}

/**
 * Fetch JSON for ISR-cached pages and metadata.
 * Non-OK responses throw so Next.js ISR preserves stale cache instead of caching error payloads.
 */
export async function fetchJsonISR<T>(
  url: string,
  revalidateSeconds = PORTAL_REVALIDATE_SECONDS,
): Promise<T> {
  const res = await fetch(url, {
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) {
    throw new FetchHttpError(url, res.status);
  }
  return (await res.json()) as T;
}

export async function fetchSiteSettingsServer(): Promise<SiteSettings> {
  const res = await fetch(`${getApiInternalUrl()}/api/site-settings`, {
    next: { revalidate: PORTAL_REVALIDATE_SECONDS },
  });
  if (!res.ok) {
    throw new FetchHttpError('/api/site-settings', res.status);
  }
  const data = (await res.json()) as Partial<SiteSettings>;
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...data,
  };
}

/**
 * Strip verification tokens and ads.txt raw lines before passing SiteSettings across the RSC boundary.
 */
export function slimSiteSettingsForClient(settings: SiteSettings): SiteSettings {
  return {
    ...DEFAULT_SITE_SETTINGS,
    gtmContainerId: settings.gtmContainerId,
    adsenseClientId: settings.adsenseClientId,
    adsenseEnabled: settings.adsenseEnabled,
    adsenseAutoAds: settings.adsenseAutoAds,
    adsenseSlotHomeTop: settings.adsenseSlotHomeTop,
    adsenseSlotCategoryTop: settings.adsenseSlotCategoryTop,
    adsenseSlotGameBottom: settings.adsenseSlotGameBottom,
    adsenseSlotGameSidebar: settings.adsenseSlotGameSidebar,
    contactEmail: settings.contactEmail,
  };
}

/**
 * Strip heavy long-form descriptions, instructions, tags, and embed URLs from Game records
 * that are only rendered as cards/swimlanes/carousel thumbnails in client components.
 */
export function slimGameForCard(game: Game, opts?: { keepTagline?: boolean }): Game {
  const keepTagline = Boolean(opts?.keepTagline);
  return {
    id: game.id,
    title: game.title,
    titleEn: game.titleEn,
    slug: game.slug,
    tagline: keepTagline ? game.tagline || game.description.slice(0, 160) : '',
    taglineEn: keepTagline ? game.taglineEn || game.descriptionEn.slice(0, 160) : '',
    description: '',
    descriptionEn: '',
    controlsHint: '',
    controlsHintEn: '',
    developer: '',
    version: '',
    categoryId: game.categoryId,
    categoryName: game.categoryName,
    categoryNameEn: game.categoryNameEn,
    categorySlug: game.categorySlug,
    categoryAccent: game.categoryAccent,
    tags: [],
    tagsEn: [],
    coverUrl: game.coverUrl,
    sourceType: game.sourceType,
    provider: game.provider,
    externalId: '',
    playUrl: '',
    sandboxUrl: '',
    bundleDir: null,
    aspectRatio: game.aspectRatio,
    inputModes: keepTagline ? game.inputModes : [],
    mobileFriendly: game.mobileFriendly,
    orientation: game.orientation,
    status: game.status,
    featured: game.featured,
    sortOrder: game.sortOrder,
    playCount: game.playCount,
    ratingAvg: game.ratingAvg,
    ratingCount: game.ratingCount,
    healthStatus: game.healthStatus,
    healthDetail: '',
    lastCheckedAt: null,
    openReportsCount: game.openReportsCount,
    ...(keepTagline && game.trendReason ? { trendReason: game.trendReason } : {}),
    publishedAt: null,
    createdAt: '',
    updatedAt: '',
  };
}

export function slimCategoryForClient(cat: Category): Category {
  return {
    ...cat,
    description: '',
    descriptionEn: '',
    createdAt: '',
  };
}
