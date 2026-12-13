import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Game } from '@/lib/types';
import {
  hasChineseGameLocalization,
  localizeGame,
  localizeHref,
  resolveRouteLocale,
} from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import {
  FetchHttpError,
  PORTAL_REVALIDATE_SECONDS,
  absoluteMediaUrl,
  buildBilingualAlternates,
  fetchSiteSettingsServer,
  slimGameForCard,
  slimSiteSettingsForClient,
} from '@/lib/seo';
import { GameDetailClient, type GameFaqItem } from '@/components/portal/GameDetailClient';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

function assertValidLocale(raw: string): 'en' | 'zh' {
  if (raw !== 'en' && raw !== 'zh') notFound();
  return resolveRouteLocale(raw);
}

async function fetchGameServer(slug: string): Promise<{ game: Game; related: Game[] } | null> {
  const url = `${getApiInternalUrl()}/api/games/${encodeURIComponent(slug)}`;
  const res = await fetch(url, {
    next: { revalidate: PORTAL_REVALIDATE_SECONDS },
  });
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new FetchHttpError(url, res.status);
  }
  return (await res.json()) as { game: Game; related: Game[] };
}

function buildGameFaqs(
  game: Game,
  title: string,
  controlsHint: string,
  isZh: boolean,
): GameFaqItem[] {
  const inputLabels = (game.inputModes || []).join(', ') || (isZh ? '键鼠/触屏' : 'Keyboard / Mouse');
  if (isZh) {
    return [
      {
        q: `《${title}》怎么操作和开始游玩？`,
        a: controlsHint
          ? `${controlsHint} 无需注册账号或下载安装包，打开页面即可在 PlayDock 剧场中直接开玩。`
          : `打开游戏剧场后即可直接开始游戏，支持 ${inputLabels} 操控。`,
      },
      {
        q: `《${title}》支持手机或平板触屏游玩吗？`,
        a: game.mobileFriendly
          ? `支持。该作品已适配移动端触屏手势（${game.orientation === 'portrait' ? '推荐竖屏' : game.orientation === 'landscape' ? '推荐横屏' : '横竖屏自适应'}），建议点击控制栏「全屏游玩」获得更佳视野。`
          : `本游戏主要针对桌面端键盘与鼠标操作优化（推荐横屏显示器体验），部分手机端可通过外接键鼠游玩。`,
      },
      {
        q: `游玩《${title}》需要付费或下载插件吗？`,
        a: `完全免费且免下载安装。游戏基于现代浏览器 HTML5 / WebGL 标准运行，收藏和游玩记录仅保存在本地浏览器。`,
      },
      {
        q: `在 PlayDock 上运行《${title}》安全吗？`,
        a:
          game.sourceType === 'hosted'
            ? `安全。PlayDock 自托管游戏统一隔离在独立跨源安全沙箱域运行，与主站 Cookie 和后台管理完全隔离。`
            : `安全。该作品来自受信任的正版分发源（${game.developer}），并定期通过 PlayDock 自动化外链与嵌入手检。`,
      },
    ];
  }

  return [
    {
      q: `How do I play ${title} online?`,
      a: controlsHint
        ? `${controlsHint} Launch ${title} instantly inside the PlayDock theater with zero downloads or sign-ups.`
        : `Click into the PlayDock theater to launch ${title} right away using ${inputLabels} controls.`,
    },
    {
      q: `Can I play ${title} on a phone or touchscreen device?`,
      a: game.mobileFriendly
        ? `Yes. ${title} is Touch Ready (${game.orientation === 'portrait' ? 'portrait recommended' : game.orientation === 'landscape' ? 'landscape recommended' : 'responsive orientation'}). Use the Fullscreen button for distraction-free mobile play.`
        : `${title} is primarily built for desktop keyboard or mouse controls, so a laptop or desktop browser provides the sharpest experience.`,
    },
    {
      q: `Is ${title} free with no download required?`,
      a: `Yes, ${title} is 100% free to play directly in your web browser via HTML5/WebGL with no installers, plugins, or account walls.`,
    },
    {
      q: `Is ${title} safe to play on PlayDock?`,
      a:
        game.sourceType === 'hosted'
          ? `Yes. Hosted HTML5 bundles execute inside PlayDock's isolated cross-origin sandbox origin with strict iframe sandboxing.`
          : `Yes. ${title} (${game.developer}) is embedded from a verified provider and monitored by PlayDock's automated embed health checker.`,
    },
  ];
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
  const data = await fetchGameServer(slug);

  if (!data || data.game.status !== 'published') {
    return {
      title: dict.detail.notFoundTitle,
      robots: { index: false, follow: false },
    };
  }

  const game = data.game;
  const loc = localizeGame(game, locale);
  const hasZhLoc = hasChineseGameLocalization(game);
  const gamePath = `/games/${encodeURIComponent(game.slug)}`;
  const enUrl = `${siteUrl}${gamePath}`;
  const pageTitle = `${loc.title} - ${dict.seo.gameTitleSuffix}`;
  const description = loc.tagline || loc.description || dict.seo.gameDefaultDesc(loc.title);
  const alternates = hasZhLoc ? buildBilingualAlternates(gamePath, locale) : { canonical: enUrl };
  const ogImage = absoluteMediaUrl(game.coverUrl, siteUrl);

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
    alternates,
    ...(locale === 'zh' && !hasZhLoc ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      url: alternates.canonical,
      siteName: dict.brandName,
      title: pageTitle,
      description,
      locale: locale === 'zh' && hasZhLoc ? 'zh_CN' : 'en_US',
      ...(hasZhLoc ? { alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'] } : {}),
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
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = assertValidLocale(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const [data, siteSettings] = await Promise.all([
    fetchGameServer(slug),
    fetchSiteSettingsServer(),
  ]);

  if (!data || data.game.status !== 'published') {
    notFound();
  }

  const game = data.game;
  const loc = localizeGame(game, locale);
  const hasZhLoc = hasChineseGameLocalization(game);
  const imgUrl = absoluteMediaUrl(game.coverUrl, siteUrl);
  const gameUrl = `${siteUrl}${localizeHref(`/games/${encodeURIComponent(game.slug)}`, locale)}`;
  const canonicalGameUrl = hasZhLoc
    ? gameUrl
    : `${siteUrl}/games/${encodeURIComponent(game.slug)}`;
  const homeUrl =
    localizeHref('/', locale) === '/' ? siteUrl : `${siteUrl}${localizeHref('/', locale)}`;

  const gameFaqs = buildGameFaqs(game, loc.title, loc.controlsHint, isZh);

  const videoGameJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: loc.title,
    ...(game.titleEn && game.titleEn !== loc.title ? { alternateName: game.titleEn } : {}),
    description: loc.description || loc.tagline,
    url: canonicalGameUrl,
    image: imgUrl,
    genre: loc.categoryName || 'Web Game',
    gamePlatform: game.mobileFriendly
      ? ['Web Browser', 'HTML5', 'Mobile Web']
      : ['Web Browser', 'HTML5'],
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    browserRequirements: 'Requires HTML5 / WebGL capable modern browser',
    isAccessibleForFree: true,
    inLanguage: hasZhLoc ? ['en', 'zh-CN'] : ['en'],
    playMode: 'SinglePlayer',
    author: {
      '@type': 'Organization',
      name: game.developer,
    },
    publisher: {
      '@type': 'Organization',
      name: 'PlayDock',
      url: siteUrl,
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
      item: homeUrl,
    },
  ];
  if (loc.categoryName && game.categorySlug) {
    crumbs.push({
      '@type': 'ListItem',
      position: 2,
      name: loc.categoryName,
      item: `${siteUrl}${localizeHref(`/category/${encodeURIComponent(game.categorySlug)}`, locale)}`,
    });
  }
  crumbs.push({
    '@type': 'ListItem',
    position: crumbs.length + 1,
    name: loc.title,
    item: gameUrl,
  });

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs,
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: gameFaqs.map((item) => ({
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoGameJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <GameDetailClient
        slug={slug}
        initialGame={game}
        initialRelated={data.related.map((g) => slimGameForCard(g))}
        siteSettings={slimSiteSettingsForClient(siteSettings)}
        faqs={gameFaqs}
      />
    </>
  );
}
