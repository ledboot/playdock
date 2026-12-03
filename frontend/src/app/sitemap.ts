import type { MetadataRoute } from 'next';
import type { Category, GameListResponse } from '@/lib/types';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  const entries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
  ];

  // Include public category pages
  try {
    const catRes = await fetch(`${apiUrl}/api/categories`, { cache: 'no-store' });
    if (catRes.ok) {
      const catData = (await catRes.json()) as { items: Category[] };
      for (const cat of catData.items) {
        if (cat.publishedCount > 0) {
          entries.push({
            url: `${siteUrl}/?category=${encodeURIComponent(cat.slug)}`,
            lastModified: new Date(cat.createdAt),
            changeFrequency: 'weekly',
            priority: 0.7,
          });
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
        cache: 'no-store',
      });
      if (!res.ok) break;
      const data = (await res.json()) as GameListResponse;
      totalPages = data.totalPages || 1;
      for (const game of data.items) {
        if (game.status === 'published') {
          entries.push({
            url: `${siteUrl}/games/${game.slug}`,
            lastModified: new Date(game.updatedAt || game.createdAt),
            changeFrequency: 'weekly',
            priority: game.featured ? 0.9 : 0.8,
          });
        }
      }
      page++;
    }
  } catch {
    // Non-fatal
  }

  return entries;
}
