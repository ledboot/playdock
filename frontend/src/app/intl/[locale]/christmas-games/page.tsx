import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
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

const COLLECTION_SLUG = 'christmas-games';
const PATH = '/christmas-games';

function assertValidLocale(raw: string): 'en' | 'zh' {
  if (raw !== 'en' && raw !== 'zh') notFound();
  return resolveRouteLocale(raw);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const collection = findCollection(COLLECTION_SLUG);
  if (!collection) {
    return { title: dict.detail.notFoundTitle, robots: { index: false, follow: false } };
  }

  const total = await loadCollectionTotal(collection);
  const n = total.toLocaleString(isZh ? 'zh-CN' : 'en-US');
  const title = (isZh ? collection.titleZh : collection.titleEn).replace('%s', n);
  const description = (isZh ? collection.metaDescZh : collection.metaDescEn).replace('%s', n);
  const alternates = buildBilingualAlternates(PATH, locale);

  return {
    title,
    description,
    keywords: isZh
      ? ['圣诞游戏', '圣诞节网页游戏', '免费圣诞小游戏', '免下载圣诞游戏', '节日游戏', 'PlayDock 游舱']
      : [
          'christmas games',
          'free christmas browser games',
          'holiday games online',
          'xmas games no download',
          'christmas puzzle games',
          'PlayDock',
        ],
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: alternates.canonical,
      siteName: dict.brandName,
      title,
      description,
      locale: isZh ? 'zh_CN' : 'en_US',
      alternateLocale: [isZh ? 'en_US' : 'zh_CN'],
      images: [`${siteUrl}/opengraph-image`],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${siteUrl}/opengraph-image`],
    },
  };
}

export default async function ChristmasGamesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const collection = findCollection(COLLECTION_SLUG);
  if (!collection) notFound();

  const [data, siteSettings] = await Promise.all([
    loadCollectionPageData(collection),
    fetchSiteSettingsServer(),
  ]);

  const h1 = isZh ? collection.h1Zh : collection.h1En;
  const n = data.total.toLocaleString(isZh ? 'zh-CN' : 'en-US');
  const description = (isZh ? collection.metaDescZh : collection.metaDescEn).replace('%s', n);
  const pageUrl = `${siteUrl}${localizeHref(PATH, locale)}`;
  const homeUrl =
    localizeHref('/', locale) === '/' ? siteUrl : `${siteUrl}${localizeHref('/', locale)}`;
  const faqs = isZh ? collection.faqsZh : collection.faqsEn;

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: h1,
    description,
    url: pageUrl,
    inLanguage: isZh ? 'zh-CN' : 'en',
    isPartOf: { '@type': 'WebSite', name: dict.brandName, url: siteUrl },
    about: { '@type': 'Thing', name: isZh ? '圣诞节' : 'Christmas' },
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: isZh ? '圣诞主题网页游戏' : 'Christmas Browser Games',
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
