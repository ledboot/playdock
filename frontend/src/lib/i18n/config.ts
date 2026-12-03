import type { Category, Game } from '@/lib/types';

export type Locale = 'zh' | 'en';

export const LOCALE_COOKIE = 'playdock_lang';

export function normalizeLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'zh' || v.startsWith('zh-')) return 'zh';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  return null;
}

/**
 * Parses an HTTP Accept-Language header (populated from the user's OS/browser settings)
 * respecting q-weights. Defaults to 'zh' if Chinese ranks highest, otherwise 'en'.
 */
export function parseAcceptLanguage(header: string | null | undefined): Locale {
  if (!header || !header.trim()) return 'en';

  const entries = header
    .split(',')
    .map((part, idx) => {
      const [langPart, ...params] = part.trim().split(';');
      let q = 1;
      for (const p of params) {
        const [k, val] = p.trim().split('=');
        if (k === 'q' && val) {
          const parsed = Number.parseFloat(val);
          if (!Number.isNaN(parsed)) q = parsed;
        }
      }
      return { lang: langPart.trim().toLowerCase(), q, idx };
    })
    .filter((e) => e.lang && e.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.idx - b.idx));

  for (const item of entries) {
    if (item.lang === 'zh' || item.lang.startsWith('zh-')) return 'zh';
    if (item.lang === 'en' || item.lang.startsWith('en-')) return 'en';
  }
  return 'en';
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  for (const lang of candidates) {
    const norm = normalizeLocale(lang);
    if (norm) return norm;
  }
  return 'en';
}

export function localizeCategory(cat: Category, locale: Locale) {
  return {
    name: locale === 'en' && cat.nameEn?.trim() ? cat.nameEn : cat.name,
    description: locale === 'en' && cat.descriptionEn?.trim() ? cat.descriptionEn : cat.description,
  };
}

export function localizeGame(game: Game, locale: Locale) {
  const isEn = locale === 'en';
  return {
    title: isEn && game.titleEn?.trim() ? game.titleEn : game.title,
    tagline: isEn && game.taglineEn?.trim() ? game.taglineEn : game.tagline,
    description: isEn && game.descriptionEn?.trim() ? game.descriptionEn : game.description,
    controlsHint: isEn && game.controlsHintEn?.trim() ? game.controlsHintEn : game.controlsHint,
    categoryName:
      isEn && game.categoryNameEn?.trim() ? game.categoryNameEn : game.categoryName,
    tags: isEn && game.tagsEn && game.tagsEn.length > 0 ? game.tagsEn : game.tags,
  };
}

export function formatPlayCountLocalized(count: number, locale: Locale): string {
  if (locale === 'zh') {
    if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
    return count.toLocaleString('zh-CN');
  }
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString('en-US');
}
