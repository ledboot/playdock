import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Category, Game, GameListResponse } from '@/lib/types';
import { localizeGame, localizeHref, resolveRouteLocale } from '@/lib/i18n/config';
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
import { StorefrontClient } from '@/components/portal/StorefrontClient';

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
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();

  const title = dict.seo.siteTitle;
  const description = dict.seo.siteDescription;
  const alternates = buildBilingualAlternates('/', locale);

  return {
    title: { absolute: title },
    description,
    alternates,
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      siteName: dict.brandName,
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${siteUrl}/opengraph-image`],
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const apiUrl = getApiInternalUrl();
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const [catRes, featRes, gamesRes, siteSettings] = await Promise.all([
    fetchJsonISR<{ items: Category[] }>(`${apiUrl}/api/categories`, PORTAL_REVALIDATE_SECONDS),
    fetchJsonISR<{ items: Game[] }>(`${apiUrl}/api/games/featured`, PORTAL_REVALIDATE_SECONDS),
    fetchJsonISR<GameListResponse>(
      `${apiUrl}/api/games?page=1&pageSize=28`,
      PORTAL_REVALIDATE_SECONDS,
    ),
    fetchSiteSettingsServer(),
  ]);

  const homeUrl = `${siteUrl}${localizeHref('/', locale) === '/' ? '' : localizeHref('/', locale)}`;

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: dict.brandName,
    alternateName: 'PlayDock',
    url: siteUrl,
    inLanguage: ['en', 'zh-CN'],
    description: dict.seo.siteDescription,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${homeUrl || siteUrl}/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'PlayDock',
    alternateName: '游舱 PlayDock',
    url: siteUrl,
    logo: `${siteUrl}/icon.svg`,
    email: siteSettings.contactEmail || 'support@playdock.top',
    description: dict.seo.siteDescription,
    sameAs: ['https://www.youtube.com/@PlayDockTop'],
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: isZh
      ? '游舱 PlayDock 热门即玩网页游戏精选'
      : 'Featured & Popular Playable Browser Games on PlayDock',
    numberOfItems: gamesRes.items.length,
    itemListElement: gamesRes.items.map((game, idx) => {
      const loc = localizeGame(game, locale);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}${localizeHref(`/games/${encodeURIComponent(game.slug)}`, locale)}`,
        name: loc.title,
        image: absoluteMediaUrl(game.coverUrl, siteUrl),
      };
    }),
  };

  const faqItems = [
    {
      q: isZh
        ? '游舱 PlayDock 上的游戏需要下载安装或注册账号吗？'
        : 'Do I need to download files or create an account to play on PlayDock?',
      a: isZh
        ? '完全不需要。所有 HTML5 与 WebGL 游戏均在浏览器内核直接渲染，点击即可开玩，收藏夹与最近游玩记录保存在本地浏览器中。'
        : 'No downloads, plugins, or sign-ups are required. Every HTML5 and WebGL title launches instantly in your browser, while favorites and recent history are stored locally.',
    },
    {
      q: isZh
        ? '手机和平板触屏设备可以畅玩吗？'
        : 'Are PlayDock games compatible with mobile phones and touchscreens?',
      a: isZh
        ? '支持。您可在顶部筛选栏开启「仅看手机可玩」或选择「触屏操控」，页面也会根据游戏方向提示横屏或全屏游玩。'
        : 'Yes. Toggle the Mobile Ready filter or Touch controls option to browse touch-adapted games, complete with portrait/landscape guidance and fullscreen support.',
    },
    {
      q: isZh
        ? '什么是 PlayDock 跨源安全沙箱？'
        : 'How does PlayDock keep embedded browser games safe?',
      a: isZh
        ? '所有自研与托管 HTML5 游戏包均部署在独立跨源域名（sandbox.playdock.top），结合严格权限限制与定时外链可用性巡检，避免游戏脚本访问主站隐私数据。'
        : 'Self-hosted HTML5 bundles execute on an isolated cross-origin sandbox domain with strict iframe permissions and automated link health checks.',
    },
    {
      q: isZh
        ? '游戏遇到黑屏、卡顿或按键失灵怎么办？'
        : 'What should I do if a game fails to load or has broken controls?',
      a: isZh
        ? '在任意游戏剧场页控制栏点击「重载」或「报错反馈」，提交工单后会直达运营审核队列，我们也会用自动化巡检及时排查替换失效源。'
        : 'Use the Reload button or click Report Issue in the game theater control bar to send a ticket straight to our ops queue for rapid inspection.',
    },
  ];

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((item) => ({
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <StorefrontClient
        initialCategories={catRes.items.map(slimCategoryForClient)}
        initialFeatured={featRes.items.map((g) => slimGameForCard(g, { keepTagline: true }))}
        initialGames={gamesRes.items.map((g, idx) =>
          slimGameForCard(g, { keepTagline: featRes.items.length === 0 && idx < 6 }),
        )}
        initialTotal={gamesRes.total}
        initialTotalPages={gamesRes.totalPages}
        initialQuery=""
        initialCategory="all"
        initialTag=""
        siteSettings={slimSiteSettingsForClient(siteSettings)}
      />
    </>
  );
}
