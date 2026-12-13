import type { MetadataRoute } from 'next';
import type { Category, GameListResponse } from '@/lib/types';
import { hasChineseGameLocalization, localizeHref } from '@/lib/i18n/config';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import { COLLECTIONS } from '@/lib/collections';
import { PORTAL_REVALIDATE_SECONDS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const CATEGORY_PAGE_SIZE = 36;

function buildBilingualEntries(
  enUrl: string,
  zhUrl: string,
  lastModified: Date,
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never',
  priority: number,
): MetadataRoute.Sitemap {
  const alternates = {
    languages: {
      en: enUrl,
      'zh-CN': zhUrl,
      'x-default': enUrl,
    },
  };
  return [
    {
      url: enUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates,
    },
    {
      url: zhUrl,
      lastModified,
      changeFrequency,
      priority,
      alternates,
    },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    ...buildBilingualEntries(siteUrl, `${siteUrl}/zh`, now, 'daily', 1),
    ...buildBilingualEntries(`${siteUrl}/about`, `${siteUrl}/zh/about`, now, 'monthly', 0.5),
    ...buildBilingualEntries(`${siteUrl}/privacy`, `${siteUrl}/zh/privacy`, now, 'monthly', 0.4),
    ...buildBilingualEntries(`${siteUrl}/terms`, `${siteUrl}/zh/terms`, now, 'monthly', 0.4),
    ...buildBilingualEntries(`${siteUrl}/contact`, `${siteUrl}/zh/contact`, now, 'monthly', 0.5),
  ];

  // SEO collection landing pages (curated cross-genre intents)
  for (const collection of COLLECTIONS) {
    // The Christmas collection is served from its own root-level marketing URL.
    const path =
      collection.slug === 'christmas-games'
        ? '/christmas-games'
        : `/collections/${collection.slug}`;
    entries.push(
      ...buildBilingualEntries(
        `${siteUrl}${path}`,
        `${siteUrl}${localizeHref(path, 'zh')}`,
        now,
        'weekly',
        0.9,
      ),
    );
  }

  // Include dedicated crawlable category hub pages and their paginated subpages
  try {
    const catRes = await fetch(`${apiUrl}/api/categories`, {
      next: { revalidate: PORTAL_REVALIDATE_SECONDS },
    });
    if (catRes.ok) {
      const catData = (await catRes.json()) as { items: Category[] };
      for (const cat of catData.items) {
        if (cat.publishedCount > 0) {
          const catPath = `/category/${encodeURIComponent(cat.slug)}`;
          const catDate = new Date(cat.createdAt || now);
          entries.push(
            ...buildBilingualEntries(
              `${siteUrl}${catPath}`,
              `${siteUrl}${localizeHref(catPath, 'zh')}`,
              catDate,
              'daily',
              0.85,
            ),
          );
          const totalCatPages = Math.ceil(cat.publishedCount / CATEGORY_PAGE_SIZE);
          for (let p = 2; p <= totalCatPages; p++) {
            const pagePath = `${catPath}/page/${p}`;
            entries.push(
              ...buildBilingualEntries(
                `${siteUrl}${pagePath}`,
                `${siteUrl}${localizeHref(pagePath, 'zh')}`,
                catDate,
                'daily',
                0.75,
              ),
            );
          }
        }
      }
    }
  } catch {
    // Non-fatal
  }

  // Include all published games in both EN and /zh locales (paginated up to 10,000 games)
  try {
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages && page <= 100) {
      const res = await fetch(`${apiUrl}/api/games?page=${page}&pageSize=100`, {
        next: { revalidate: PORTAL_REVALIDATE_SECONDS },
      });
      if (!res.ok) break;
      const data = (await res.json()) as GameListResponse;
      totalPages = data.totalPages || 1;
      for (const game of data.items) {
        if (game.status === 'published') {
          const gamePath = `/games/${encodeURIComponent(game.slug)}`;
          const lastModified = new Date(game.updatedAt || game.createdAt || now);
          const priority = game.featured ? 0.9 : 0.8;
          if (hasChineseGameLocalization(game)) {
            entries.push(
              ...buildBilingualEntries(
                `${siteUrl}${gamePath}`,
                `${siteUrl}${localizeHref(gamePath, 'zh')}`,
                lastModified,
                'weekly',
                priority,
              ),
            );
          } else {
            entries.push({
              url: `${siteUrl}${gamePath}`,
              lastModified,
              changeFrequency: 'weekly',
              priority,
            });
          }
        }
      }
      page++;
    }
  } catch {
    // Non-fatal
  }

  return entries;
}
