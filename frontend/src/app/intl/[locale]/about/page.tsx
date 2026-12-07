import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Category } from '@/lib/types';
import { localizeHref, resolveRouteLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import {
  PORTAL_REVALIDATE_SECONDS,
  buildBilingualAlternates,
  fetchJsonISR,
  fetchSiteSettingsServer,
  slimCategoryForClient,
} from '@/lib/seo';
import { LegalPageShell } from '@/components/portal/LegalPageShell';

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
  const alternates = buildBilingualAlternates('/about', locale);
  const isZh = locale === 'zh';

  const title = isZh
    ? '关于游舱 PlayDock — 跨源沙箱 HTML5 游戏平台'
    : 'About PlayDock — Instant Browser Arcade';
  const description = isZh
    ? '了解游舱 PlayDock（playdock.top）的架构设计、跨源安全沙箱机制、正版合作游戏源与质量巡检流程。'
    : 'Learn about PlayDock (playdock.top): cross-origin HTML5 game sandboxing, GameDistribution licensing, and automated quality checks.';

  return {
    title,
    description,
    alternates,
    openGraph: {
      type: 'website',
      url: alternates.canonical,
      siteName: dict.brandName,
      title,
      description,
    },
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = assertValidLocale(rawLocale);
  const [catRes, siteSettings] = await Promise.all([
    fetchJsonISR<{ items: Category[] }>(
      `${getApiInternalUrl()}/api/categories`,
      PORTAL_REVALIDATE_SECONDS,
    ),
    fetchSiteSettingsServer(),
  ]);
  const categories = catRes.items.map(slimCategoryForClient);
  const siteUrl = getSiteUrl();
  const isZh = locale === 'zh';

  const aboutJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: isZh ? '关于游舱 PlayDock' : 'About PlayDock',
    url: `${siteUrl}${localizeHref('/about', locale)}`,
    mainEntity: {
      '@type': 'Organization',
      name: 'PlayDock',
      alternateName: '游舱 PlayDock',
      url: siteUrl,
      logo: `${siteUrl}/icon.svg`,
      email: siteSettings.contactEmail || 'support@playdock.top',
      sameAs: ['https://www.youtube.com/@PlayDockTop'],
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutJsonLd) }}
      />
      <LegalPageShell
        categories={categories}
        breadcrumbLabel={isZh ? '关于我们' : 'About'}
        badgeText={isZh ? '平台架构与定位' : 'ABOUT PLAYDOCK'}
        title={isZh ? '关于游舱 PlayDock' : 'About PlayDock'}
        subtitle={
          isZh
            ? '为桌面端与移动端玩家打造零安装、低延迟、跨源隔离的 HTML5 & WebGL 游戏舱。'
            : 'Building a fast, zero-download, cross-origin sandboxed HTML5 & WebGL game portal for desktop and mobile players.'
        }
      >
        {isZh ? (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">1. 我们的使命</h2>
              <p>
                游舱 PlayDock（<strong className="text-foreground">playdock.top</strong>）致力于让每位玩家都能在几秒内打开浏览器即刻畅玩精品小游戏——无需繁琐下载、无需安装插件，也不强迫登录注册。我们同时支持简体中文与英文界面，覆盖动作街机、太空射击、3D 赛车、策略益智与脑力挑战等频道。
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                2. 跨源安全沙箱与正版游戏来源
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-foreground">PlayDock 原创自研：</strong>
                  所有托管于本平台的自研 HTML5 作品均部署在独立跨源沙箱域名（sandbox.playdock.top），与主站本地存储及管理后台严格隔离。
                </li>
                <li>
                  <strong className="text-foreground">GameDistribution 官方正版合作：</strong>
                  我们直连 GameDistribution 全球 HTML5/WebGL 分发目录，并自动校验 HTTP 可达性、CSP 策略与移动端触屏适配状态。
                </li>
                <li>
                  <strong className="text-foreground">玩家反馈直通队列：</strong>
                  任何加载异常或操作冲突都可通过游戏页面「报错反馈」提交工单，协助运营团队持续维护游戏可用性。
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                3. 面向搜索引擎与 AI 代理的开放索引
              </h2>
              <p>
                游舱 PlayDock 遵循开放网络标准，提供实时更新的{' '}
                <a href="/sitemap.xml" className="font-semibold text-primary underline">
                  XML Sitemap
                </a>
                、结构化 Schema.org 数据以及专为 AI 检索系统设计的{' '}
                <a href="/llms.txt" className="font-semibold text-primary underline">
                  /llms.txt
                </a>{' '}
                和{' '}
                <a href="/llms-full.txt" className="font-semibold text-primary underline">
                  /llms-full.txt
                </a>
                。
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">4. 联系我们</h2>
              <p>
                商务合作、开发者投稿或版权反馈，请访问{' '}
                <Link
                  href={localizeHref('/contact', locale)}
                  className="font-semibold text-primary underline"
                >
                  联系与 DMCA 页面
                </Link>{' '}
                或发送邮件至{' '}
                <a
                  href={`mailto:${siteSettings.contactEmail || 'support@playdock.top'}`}
                  className="font-semibold text-signal underline"
                >
                  {siteSettings.contactEmail || 'support@playdock.top'}
                </a>
                。
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">1. Our Mission</h2>
              <p>
                PlayDock (<strong className="text-foreground">playdock.top</strong>) is built around one simple idea: jumping into a great browser game should take one click and zero downloads. Inspired by tactile handheld hardware, our bilingual English &amp; Simplified Chinese deck brings curated HTML5 and WebGL games to desktop and mobile browsers alike.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                2. Isolated Sandboxing &amp; Licensed Content
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-foreground">Cross-Origin Sandbox Isolation:</strong>{' '}
                  Self-hosted HTML5 originals execute on an isolated sandbox origin (sandbox.playdock.top) with strict iframe permissions and automated integrity verification.
                </li>
                <li>
                  <strong className="text-foreground">Official GameDistribution Integration:</strong>{' '}
                  Licensed third-party HTML5 and WebGL games are synced from the GameDistribution catalog with verified SDK referrer parameters and automated embed health checks.
                </li>
                <li>
                  <strong className="text-foreground">Community Issue Reporting:</strong>{' '}
                  Every game page includes a 1-click issue reporter so broken links or control glitches are reviewed promptly.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">
                3. Open Indexing for Search &amp; AI Assistants
              </h2>
              <p>
                PlayDock publishes machine-readable{' '}
                <a href="/sitemap.xml" className="font-semibold text-primary underline">
                  XML Sitemaps
                </a>
                , VideoGame &amp; FAQPage JSON-LD metadata, and curated Markdown directories at{' '}
                <a href="/llms.txt" className="font-semibold text-primary underline">
                  /llms.txt
                </a>{' '}
                and{' '}
                <a href="/llms-full.txt" className="font-semibold text-primary underline">
                  /llms-full.txt
                </a>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-display text-lg font-bold text-foreground">4. Get in Touch</h2>
              <p>
                For developer submissions, partnerships, or copyright inquiries, visit our{' '}
                <Link
                  href={localizeHref('/contact', locale)}
                  className="font-semibold text-primary underline"
                >
                  Contact &amp; DMCA page
                </Link>{' '}
                or email{' '}
                <a
                  href={`mailto:${siteSettings.contactEmail || 'support@playdock.top'}`}
                  className="font-semibold text-signal underline"
                >
                  {siteSettings.contactEmail || 'support@playdock.top'}
                </a>
                .
              </p>
            </section>
          </>
        )}
      </LegalPageShell>
    </>
  );
}
