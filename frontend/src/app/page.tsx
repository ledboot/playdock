import { Suspense } from 'react';
import type { Metadata } from 'next';
import type { Category, Game, GameListResponse } from '@/lib/types';
import { localizeCategory, localizeGame } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getRequestLocale, getSiteUrl } from '@/lib/i18n/server';
import { StorefrontClient } from '@/components/portal/StorefrontClient';

export const dynamic = 'force-dynamic';

interface HomeSearchParams {
  q?: string;
  category?: string;
  tag?: string;
}

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const locale = await getRequestLocale();
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  let title = dict.seo.siteTitle;
  let description = dict.seo.siteDescription;
  let canonical = '/';

  if (params.category && params.category !== 'all') {
    const cats = await fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] });
    const match = cats.items.find((c) => c.slug === params.category);
    if (match) {
      const loc = localizeCategory(match, locale);
      title =
        locale === 'zh'
          ? `${loc.name}在线小游戏合集`
          : `${loc.name} Browser Games`;
      description = loc.description || dict.seo.siteDescription;
      canonical = `/?category=${encodeURIComponent(match.slug)}`;
    }
  } else if (params.tag) {
    title =
      locale === 'zh'
        ? `#${params.tag} 标签游戏合集`
        : `#${params.tag} Games`;
  }

  return {
    title: params.category || params.tag ? title : { absolute: title },
    description,
    alternates: {
      canonical,
    },
    robots: params.q
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: `${siteUrl}${canonical}`,
      siteName: dict.brandName,
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
      type: 'website',
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}) {
  const params = await searchParams;
  const locale = await getRequestLocale();
  const dict = getDictionary(locale);
  const apiUrl = getApiInternalUrl();
  const siteUrl = getSiteUrl();

  const qs = new URLSearchParams({ page: '1', pageSize: '24' });
  if (params.q) qs.set('q', params.q);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.tag) qs.set('tag', params.tag);

  const [catRes, featRes, gamesRes] = await Promise.all([
    fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] }),
    fetchJsonSafe<{ items: Game[] }>(`${apiUrl}/api/games/featured`, { items: [] }),
    fetchJsonSafe<GameListResponse>(`${apiUrl}/api/games?${qs.toString()}`, {
      items: [],
      total: 0,
      page: 1,
      pageSize: 24,
      totalPages: 1,
    }),
  ]);

  // Structured data (WebSite with SearchAction + ItemList of published games)
  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: dict.brandName,
    url: siteUrl,
    inLanguage: ['zh-CN', 'en'],
    description: dict.seo.siteDescription,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: dict.home.allPlayableGames(gamesRes.total),
    numberOfItems: gamesRes.items.length,
    itemListElement: gamesRes.items.map((game, idx) => {
      const loc = localizeGame(game, locale);
      const imgUrl = game.coverUrl.startsWith('http')
        ? game.coverUrl
        : `${siteUrl}${game.coverUrl}`;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}/games/${game.slug}`,
        name: loc.title,
        image: imgUrl,
      };
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <Suspense fallback={null}>
        <StorefrontClient
          initialCategories={catRes.items}
          initialFeatured={featRes.items}
          initialGames={gamesRes.items}
          initialTotal={gamesRes.total}
          initialTotalPages={gamesRes.totalPages}
          initialQuery={params.q ?? ''}
          initialCategory={params.category ?? 'all'}
          initialTag={params.tag ?? ''}
        />
      </Suspense>
    </>
  );
}
