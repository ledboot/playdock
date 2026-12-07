import type { MetadataRoute } from 'next';
import type { Category, GameListResponse } from '@/lib/types';
import { localizeHref } from '@/lib/i18n/config';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import { COLLECTIONS } from '@/lib/collections';
import { PORTAL_REVALIDATE_SECONDS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

function buildEntry(
  url: string,
  zhUrl: string,
  lastModified: Date,
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never',
  priority: number,
): MetadataRoute.Sitemap[number] {
  return {
    url,
    lastModified,
    changeFrequency,
    priority,
    alternates: {
      languages: {
        en: url,
        'zh-CN': zhUrl,
      },
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    buildEntry(siteUrl, `${siteUrl}/zh`, now, 'daily', 1),
    buildEntry(`${siteUrl}/about`, `${siteUrl}/zh/about`, now, 'monthly', 0.5),
    buildEntry(`${siteUrl}/privacy`, `${siteUrl}/zh/privacy`, now, 'monthly', 0.4),
    buildEntry(`${siteUrl}/terms`, `${siteUrl}/zh/terms`, now, 'monthly', 0.4),
    buildEntry(`${siteUrl}/contact`, `${siteUrl}/zh/contact`, now, 'monthly', 0.5),
  ];

  // SEO collection landing pages (curated cross-genre intents)
  for (const collection of COLLECTIONS) {
    // The Christmas collection is served from its own root-level marketing URL.
    const path =
      collection.slug === 'christmas-games'
        ? '/christmas-games'
        : `/collections/${collection.slug}`;
    const collectionUrl = `${siteUrl}${path}`;
    entries.push(
      buildEntry(collectionUrl, `${siteUrl}${localizeHref(path, 'zh')}`, now, 'weekly', 0.9),
    );
  }

  // Include dedicated crawlable category hub pages
  try {
    const catRes = await fetch(`${apiUrl}/api/categories`, {
      next: { revalidate: PORTAL_REVALIDATE_SECONDS },
    });
    if (catRes.ok) {
      const catData = (await catRes.json()) as { items: Category[] };
      for (const cat of catData.items) {
        if (cat.publishedCount > 0) {
          const catPath = `/category/${encodeURIComponent(cat.slug)}`;
          entries.push(
            buildEntry(
              `${siteUrl}${catPath}`,
              `${siteUrl}${localizeHref(catPath, 'zh')}`,
              new Date(cat.createdAt || now),
              'daily',
              0.85,
            ),
          );
        }
      }
    }
  } catch {
    // Non-fatal
  }

  // Include all published games (paginated up to 5000)
  try {
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages && page <= 50) {
      const res = await fetch(`${apiUrl}/api/games?page=${page}&pageSize=100`, {
        next: { revalidate: PORTAL_REVALIDATE_SECONDS },
      });
      if (!res.ok) break;
      const data = (await res.json()) as GameListResponse;
      totalPages = data.totalPages || 1;
      for (const game of data.items) {
        if (game.status === 'published') {
          const gamePath = `/games/${encodeURIComponent(game.slug)}`;
          entries.push(
            buildEntry(
              `${siteUrl}${gamePath}`,
              `${siteUrl}${localizeHref(gamePath, 'zh')}`,
              new Date(game.updatedAt || game.createdAt || now),
              'weekly',
              game.featured ? 0.9 : 0.8,
            ),
          );
        }
      }
      page++;
    }
  } catch {
    // Non-fatal
  }

  return entries;
}
