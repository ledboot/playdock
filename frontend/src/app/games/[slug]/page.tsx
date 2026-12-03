import type { Metadata } from 'next';
import type { Game } from '@/lib/types';
import { localizeGame } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getRequestLocale, getSiteUrl } from '@/lib/i18n/server';
import { GameDetailClient } from '@/components/portal/GameDetailClient';

export const dynamic = 'force-dynamic';

async function fetchGameServer(slug: string): Promise<{ game: Game; related: Game[] } | null> {
  try {
    const res = await fetch(`${getApiInternalUrl()}/api/games/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as { game: Game; related: Game[] };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const data = await fetchGameServer(slug);

  if (!data || data.game.status !== 'published') {
    return {
      title: dict.detail.notFoundTitle,
      robots: { index: false, follow: false },
    };
  }

  const game = data.game;
  const loc = localizeGame(game, locale);
  const pageTitle = `${loc.title} - ${dict.seo.gameTitleSuffix}`;
  const description = loc.tagline || loc.description || dict.seo.gameDefaultDesc(loc.title);
  const canonicalUrl = `${siteUrl}/games/${game.slug}`;
  const ogImage = game.coverUrl.startsWith('http')
    ? game.coverUrl
    : `${siteUrl}${game.coverUrl}`;

  const keywords = [
    loc.title,
    ...(game.titleEn && game.titleEn !== loc.title ? [game.titleEn] : []),
    ...(loc.categoryName ? [loc.categoryName] : []),
    ...loc.tags,
    game.developer,
    ...dict.seo.keywords.slice(0, 4),
  ];

  return {
    title: pageTitle,
    description,
    keywords,
    alternates: {
      canonical: `/games/${game.slug}`,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: dict.brandName,
      title: pageTitle,
      description,
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
      images: [
        {
          url: ogImage,
          width: 800,
          height: 500,
          alt: loc.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description,
      images: [ogImage],
    },
  };
}

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getRequestLocale();
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const data = await fetchGameServer(slug);

  let videoGameJsonLd: Record<string, unknown> | null = null;
  let breadcrumbJsonLd: Record<string, unknown> | null = null;

  if (data && data.game.status === 'published') {
    const game = data.game;
    const loc = localizeGame(game, locale);
    const imgUrl = game.coverUrl.startsWith('http')
      ? game.coverUrl
      : `${siteUrl}${game.coverUrl}`;

    videoGameJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: loc.title,
      ...(game.titleEn && game.titleEn !== loc.title ? { alternateName: game.titleEn } : {}),
      description: loc.description || loc.tagline,
      url: `${siteUrl}/games/${game.slug}`,
      image: imgUrl,
      genre: loc.categoryName || 'Web Game',
      gamePlatform: game.mobileFriendly
        ? ['Web Browser', 'HTML5', 'Mobile Web']
        : ['Web Browser', 'HTML5'],
      applicationCategory: 'Game',
      operatingSystem: 'Any',
      inLanguage: ['zh-CN', 'en'],
      playMode: 'SinglePlayer',
      author: {
        '@type': 'Organization',
        name: game.developer,
      },
      softwareVersion: game.version,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
      ...(game.ratingCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: game.ratingAvg,
              ratingCount: game.ratingCount,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
    };

    const crumbs: Array<Record<string, unknown>> = [
      {
        '@type': 'ListItem',
        position: 1,
        name: dict.nav.home,
        item: siteUrl,
      },
    ];
    if (loc.categoryName && game.categorySlug) {
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: loc.categoryName,
        item: `${siteUrl}/?category=${encodeURIComponent(game.categorySlug)}`,
      });
    }
    crumbs.push({
      '@type': 'ListItem',
      position: crumbs.length + 1,
      name: loc.title,
      item: `${siteUrl}/games/${game.slug}`,
    });

    breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs,
    };
  }

  return (
    <>
      {videoGameJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoGameJsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
      <GameDetailClient
        slug={slug}
        initialGame={data?.game ?? null}
        initialRelated={data?.related ?? []}
      />
    </>
  );
}
