import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Category, GameListResponse } from '@/lib/types';
import { localizeCategory, localizeGame, localizeHref, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import {
  PORTAL_REVALIDATE_SECONDS,
  absoluteMediaUrl,
  buildBilingualAlternates,
  fetchJsonISR,
  fetchSiteSettingsServer,
  slimCategoryForClient,
  slimGameForCard,
  slimSiteSettingsForClient,
} from '@/lib/seo';
import { CategoryHubClient, type CategoryFaqItem } from '@/components/portal/CategoryHubClient';

function buildCategoryFaqs(
  catName: string,
  total: number,
  touchCount: number,
  isZh: boolean,
): CategoryFaqItem[] {
  if (isZh) {
    return [
      {
        q: `${catName}专区的游戏全部免费吗？`,
        a: `是的。游舱 PlayDock 收录的 ${total} 款${catName}网页游戏全部免费开放，点击封面即可直接在浏览器运行，无需下载客户端或充值解锁。`,
      },
      {
        q: `手机或平板可以玩${catName}游戏吗？`,
        a: `当前频道内共有 ${touchCount} 款游戏针对触屏手势做了专门适配，支持全屏与横竖屏自适应体验。`,
      },
      {
        q: `运行${catName}游戏对设备配置有要求吗？`,
        a: `只需使用现代浏览器（Chrome、Safari、Edge 或 Firefox）即可流畅加载大多数 HTML5 与 WebGL 作品。`,
      },
    ];
  }

  return [
    {
      q: `Are all ${catName} games on PlayDock free to play?`,
      a: `Yes. All ${total} ${catName} titles on PlayDock launch instantly in your browser at zero cost with no downloads or registration required.`,
    },
    {
      q: `Can I play ${catName} browser games on mobile or tablet?`,
      a: `${touchCount} titles in this ${catName} collection are marked Touch Ready for smartphones and tablets, with fullscreen support built into the game theater.`,
    },
    {
      q: `Are ${catName} HTML5 and WebGL games safe to launch here?`,
      a: `Yes. Self-hosted bundles run inside PlayDock's isolated cross-origin sandbox while external titles undergo automated availability and embed checks.`,
    },
  ];
}

export async function generateCategoryMetadata({
  locale,
  slug,
  page,
}: {
  locale: Locale;
  slug: string;
  page: number;
}): Promise<Metadata> {
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  const catRes = await fetchJsonISR<{ items: Category[] }>(
    `${apiUrl}/api/categories`,
    PORTAL_REVALIDATE_SECONDS,
  );
  const match = catRes.items.find((c) => c.slug === slug);
  if (!match) {
    return {
      title: dict.detail.notFoundTitle,
      robots: { index: false, follow: false },
    };
  }

  const loc = localizeCategory(match, locale);
  const pageSuffix =
    page > 1 ? (locale === 'zh' ? ` - 第 ${page} 页` : ` - Page ${page}`) : '';
  const title =
    locale === 'zh'
      ? `${loc.name}在线小游戏大全${pageSuffix} — 免下载即点即玩`
      : `${loc.name} Games${pageSuffix} — Play Free HTML5 Online`;
  const description =
    loc.description ||
    (locale === 'zh'
      ? `在游舱 PlayDock 免费游玩精选 ${loc.name} HTML5 网页小游戏，免安装、安全沙箱运行、支持键鼠与触屏。`
      : `Play free instant ${loc.name} HTML5 and WebGL browser games on PlayDock with zero downloads.`);

  const basePath = `/category/${encodeURIComponent(match.slug)}${page > 1 ? `/page/${page}` : ''}`;
  const alternates = buildBilingualAlternates(basePath, locale);

  return {
    title,
    description,
    keywords: [loc.name, `${loc.name} games`, 'HTML5 games', 'browser games', 'PlayDock'],
    alternates,
    openGraph: {
      type: 'website',
      url: alternates.canonical,
      siteName: dict.brandName,
      title,
      description,
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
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

export async function renderCategoryPage({
  locale,
  slug,
  page,
}: {
  locale: Locale;
  slug: string;
  page: number;
}) {
  const dict = getDictionary(locale);
  const apiUrl = getApiInternalUrl();
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const [catRes, gamesRes, siteSettings] = await Promise.all([
    fetchJsonISR<{ items: Category[] }>(`${apiUrl}/api/categories`, PORTAL_REVALIDATE_SECONDS),
    fetchJsonISR<GameListResponse>(
      `${apiUrl}/api/games?category=${encodeURIComponent(slug)}&sort=popular&page=${page}&pageSize=36`,
      PORTAL_REVALIDATE_SECONDS,
    ),
    fetchSiteSettingsServer(),
  ]);

  const category = catRes.items.find((c) => c.slug === slug);
  if (!category) {
    notFound();
  }
  if (page > 1 && page > (gamesRes.totalPages || 1)) {
    notFound();
  }

  const catLoc = localizeCategory(category, locale);
  const touchReadyCount = gamesRes.items.filter((g) => g.mobileFriendly).length;
  const faqs = buildCategoryFaqs(
    catLoc.name,
    gamesRes.total || category.publishedCount,
    touchReadyCount,
    isZh,
  );

  const pagePath = `/category/${encodeURIComponent(category.slug)}${page > 1 ? `/page/${page}` : ''}`;
  const pageUrl = `${siteUrl}${localizeHref(pagePath, locale)}`;
  const homeUrl =
    localizeHref('/', locale) === '/' ? siteUrl : `${siteUrl}${localizeHref('/', locale)}`;

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: isZh ? `${catLoc.name}在线游戏` : `${catLoc.name} Browser Games`,
    description: catLoc.description,
    url: pageUrl,
    inLanguage: isZh ? 'zh-CN' : 'en',
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: catLoc.name,
    numberOfItems: gamesRes.items.length,
    itemListElement: gamesRes.items.map((game, idx) => {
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
      {
        '@type': 'ListItem',
        position: 1,
        name: dict.nav.home,
        item: homeUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: catLoc.name,
        item: `${siteUrl}${localizeHref(`/category/${encodeURIComponent(category.slug)}`, locale)}`,
      },
    ],
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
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
      <CategoryHubClient
        category={category}
        categories={catRes.items.map(slimCategoryForClient)}
        games={gamesRes.items.map((g) => slimGameForCard(g))}
        total={gamesRes.total}
        page={gamesRes.page || page}
        totalPages={gamesRes.totalPages || 1}
        touchReadyCount={touchReadyCount}
        siteSettings={slimSiteSettingsForClient(siteSettings)}
        faqs={faqs}
      />
    </>
  );
}
