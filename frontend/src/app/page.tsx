import { Suspense } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { Category, Game, GameListResponse } from '@/lib/types';
import { localizeCategory, localizeGame } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getRequestLocale, getSiteUrl } from '@/lib/i18n/server';
import { absoluteMediaUrl, buildBilingualAlternates, fetchSiteSettingsServer } from '@/lib/seo';
import { StorefrontClient } from '@/components/portal/StorefrontClient';

export const dynamic = 'force-dynamic';

interface HomeSearchParams {
  q?: string;
  category?: string;
  tag?: string;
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

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const locale = await getRequestLocale(params.lang);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  let title = dict.seo.siteTitle;
  let description = dict.seo.siteDescription;
  let canonicalPath = '/';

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
      canonicalPath = `/category/${encodeURIComponent(match.slug)}`;
    }
  } else if (params.tag) {
    title =
      locale === 'zh'
        ? `#${params.tag} 标签游戏合集`
        : `#${params.tag} Games`;
  }

  const headerStore = await headers();
  const explicitLang = params.lang ?? headerStore.get('x-playdock-lang');
  const alternates = buildBilingualAlternates(canonicalPath, explicitLang);

  return {
    title: params.category || params.tag ? title : { absolute: title },
    description,
    alternates,
    robots:
      params.q || params.tag
        ? { index: false, follow: true }
        : { index: true, follow: true },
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
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}) {
  const params = await searchParams;
  const locale = await getRequestLocale(params.lang);
  const dict = getDictionary(locale);
  const apiUrl = getApiInternalUrl();
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const qs = new URLSearchParams({ page: '1', pageSize: '28' });
  if (params.q) qs.set('q', params.q);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.tag) qs.set('tag', params.tag);

  const [catRes, featRes, gamesRes, siteSettings] = await Promise.all([
    fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] }),
    fetchJsonSafe<{ items: Game[] }>(`${apiUrl}/api/games/featured`, { items: [] }),
    fetchJsonSafe<GameListResponse>(`${apiUrl}/api/games?${qs.toString()}`, {
      items: [],
      total: 0,
      page: 1,
      pageSize: 28,
      totalPages: 1,
    }),
    fetchSiteSettingsServer(),
  ]);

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
        urlTemplate: `${siteUrl}/?q={search_term_string}`,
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
    name: dict.home.allPlayableGames(gamesRes.total),
    numberOfItems: gamesRes.items.length,
    itemListElement: gamesRes.items.map((game, idx) => {
      const loc = localizeGame(game, locale);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        url: `${siteUrl}/games/${encodeURIComponent(game.slug)}`,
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
          siteSettings={siteSettings}
        />
      </Suspense>
    </>
  );
}
