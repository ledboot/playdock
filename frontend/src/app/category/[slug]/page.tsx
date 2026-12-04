import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Category, GameListResponse } from '@/lib/types';
import { localizeCategory, localizeGame } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getRequestLocale, getSiteUrl } from '@/lib/i18n/server';
import { absoluteMediaUrl, buildBilingualAlternates, fetchSiteSettingsServer } from '@/lib/seo';
import { CategoryHubClient, type CategoryFaqItem } from '@/components/portal/CategoryHubClient';

export const dynamic = 'force-dynamic';

interface CategorySearchParams {
  page?: string;
  lang?: string;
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

function buildCategoryFaqs(catName: string, total: number, touchCount: number, isZh: boolean): CategoryFaqItem[] {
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

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<CategorySearchParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const locale = await getRequestLocale(sp.lang);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  const catRes = await fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] });
  const match = catRes.items.find((c) => c.slug === slug);
  if (!match) {
    return {
      title: dict.detail.notFoundTitle,
      robots: { index: false, follow: false },
    };
  }

  const loc = localizeCategory(match, locale);
  const title =
    locale === 'zh'
      ? `${loc.name}在线小游戏大全 — 免下载即点即玩`
      : `${loc.name} Games — Play Free HTML5 Online`;
  const description =
    loc.description ||
    (locale === 'zh'
      ? `在游舱 PlayDock 免费游玩精选 ${loc.name} HTML5 网页小游戏，免安装、安全沙箱运行、支持键鼠与触屏。`
      : `Play free instant ${loc.name} HTML5 and WebGL browser games on PlayDock with zero downloads.`);

  const pageNum = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);
  const basePath = `/category/${encodeURIComponent(match.slug)}${pageNum > 1 ? `?page=${pageNum}` : ''}`;
  const alternates = buildBilingualAlternates(basePath, sp.lang);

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

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<CategorySearchParams>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const locale = await getRequestLocale(sp.lang);
  const dict = getDictionary(locale);
  const apiUrl = getApiInternalUrl();
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';
  const page = Math.max(1, Number.parseInt(sp.page || '1', 10) || 1);

  const [catRes, gamesRes, siteSettings] = await Promise.all([
    fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] }),
    fetchJsonSafe<GameListResponse>(
      `${apiUrl}/api/games?category=${encodeURIComponent(slug)}&sort=popular&page=${page}&pageSize=36`,
      { items: [], total: 0, page: 1, pageSize: 36, totalPages: 1 },
    ),
    fetchSiteSettingsServer(),
  ]);

  const category = catRes.items.find((c) => c.slug === slug);
  if (!category) {
    notFound();
  }

  const catLoc = localizeCategory(category, locale);
  const touchReadyCount = gamesRes.items.filter((g) => g.mobileFriendly).length;
  const faqs = buildCategoryFaqs(catLoc.name, gamesRes.total || category.publishedCount, touchReadyCount, isZh);

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: isZh ? `${catLoc.name}在线游戏` : `${catLoc.name} Browser Games`,
    description: catLoc.description,
    url: `${siteUrl}/category/${encodeURIComponent(category.slug)}`,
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
        url: `${siteUrl}/games/${encodeURIComponent(game.slug)}`,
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
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: catLoc.name,
        item: `${siteUrl}/category/${encodeURIComponent(category.slug)}`,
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
        categories={catRes.items}
        games={gamesRes.items}
        total={gamesRes.total}
        page={gamesRes.page || page}
        totalPages={gamesRes.totalPages || 1}
        touchReadyCount={touchReadyCount}
        siteSettings={siteSettings}
        faqs={faqs}
      />
    </>
  );
}
