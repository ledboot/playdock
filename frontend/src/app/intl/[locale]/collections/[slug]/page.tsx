import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getSiteUrl } from '@/lib/i18n/server';
import { localizeGame, localizeHref, resolveRouteLocale } from '@/lib/i18n/config';
import {
  absoluteMediaUrl,
  buildBilingualAlternates,
  fetchSiteSettingsServer,
  slimCategoryForClient,
  slimGameForCard,
  slimSiteSettingsForClient,
} from '@/lib/seo';
import { findCollection } from '@/lib/collections';
import { loadCollectionPageData, loadCollectionTotal } from '@/lib/collection-server';
import { CollectionLandingClient } from '@/components/portal/CollectionLandingClient';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

function assertValidLocale(raw: string): 'en' | 'zh' {
  if (raw !== 'en' && raw !== 'zh') notFound();
  return resolveRouteLocale(raw);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const collection = findCollection(slug);
  if (!collection) {
    return { title: dict.detail.notFoundTitle, robots: { index: false, follow: false } };
  }

  const total = await loadCollectionTotal(collection);

  const titleTemplate = isZh ? collection.titleZh : collection.titleEn;
  const description = isZh ? collection.metaDescZh : collection.metaDescEn;
  const title = titleTemplate.replace('%s', total.toLocaleString(isZh ? 'zh-CN' : 'en-US'));
  const desc = description.replace('%s', total.toLocaleString(isZh ? 'zh-CN' : 'en-US'));

  const alternates = buildBilingualAlternates(`/collections/${collection.slug}`, locale);

  return {
    title,
    description: desc,
    keywords: [
      isZh ? '网页游戏' : 'browser games',
      isZh ? '免下载游戏' : 'games without download',
      isZh ? 'HTML5 游戏' : 'HTML5 games',
      ...(isZh ? collection.faqsZh : collection.faqsEn).slice(0, 2).map((f) => f.q),
      'PlayDock',
    ],
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: alternates.canonical,
      siteName: dict.brandName,
      title,
      description: desc,
      locale: isZh ? 'zh_CN' : 'en_US',
      alternateLocale: [isZh ? 'en_US' : 'zh_CN'],
      images: [`${siteUrl}/opengraph-image`],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: desc,
      images: [`${siteUrl}/opengraph-image`],
    },
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const collection = findCollection(slug);
  if (!collection) notFound();

  // The Christmas landing owns the clean root-level URL; keep a single
  // canonical address instead of serving the same collection twice.
  if (collection.slug === 'christmas-games') {
    permanentRedirect(localizeHref('/christmas-games', locale));
  }

  const [data, siteSettings] = await Promise.all([
    loadCollectionPageData(collection),
    fetchSiteSettingsServer(),
  ]);

  const h1 = isZh ? collection.h1Zh : collection.h1En;
  const metaDesc = (isZh ? collection.metaDescZh : collection.metaDescEn).replace(
    '%s',
    data.total.toLocaleString(isZh ? 'zh-CN' : 'en-US'),
  );
  const pageUrl = `${siteUrl}${localizeHref(`/collections/${collection.slug}`, locale)}`;
  const homeUrl =
    localizeHref('/', locale) === '/' ? siteUrl : `${siteUrl}${localizeHref('/', locale)}`;
  const faqs = isZh ? collection.faqsZh : collection.faqsEn;

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: h1,
    description: metaDesc,
    url: pageUrl,
    inLanguage: isZh ? 'zh-CN' : 'en',
    isPartOf: { '@type': 'WebSite', name: dict.brandName, url: siteUrl },
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: h1,
    numberOfItems: data.games.length,
    itemListElement: data.games.map((game, idx) => {
      const gLoc = localizeGame(game, locale);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}${localizeHref(`/games/${encodeURIComponent(game.slug)}`, locale)}`,
        name: gLoc.title,
        image: absoluteMediaUrl(game.coverUrl, siteUrl),
      };
    }),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: dict.nav.home, item: homeUrl },
      { '@type': 'ListItem', position: 2, name: h1, item: pageUrl },
    ],
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <CollectionLandingClient
        collection={collection}
        games={data.games.map((g) => slimGameForCard(g))}
        total={data.total}
        categories={data.categories.map(slimCategoryForClient)}
        siteSettings={slimSiteSettingsForClient(siteSettings)}
      />
    </>
  );
}
