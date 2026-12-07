import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Category } from '@/lib/types';
import { localizeHref, resolveRouteLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getApiInternalUrl } from '@/lib/i18n/server';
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
  const alternates = buildBilingualAlternates('/privacy', locale);
  const isZh = locale === 'zh';

  const title = isZh ? '隐私政策与 Cookie 声明' : 'Privacy Policy & Cookie Notice';
  const description = isZh
    ? '游舱 PlayDock（playdock.top）隐私政策：说明本地存储、Google AdSense 广告 Cookie、分析工具及用户数据控制权利。'
    : 'PlayDock (playdock.top) Privacy Policy covering local storage, Google AdSense advertising cookies, analytics, and opt-out controls.';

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

export default async function PrivacyPage({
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
  const isZh = locale === 'zh';
  const email = siteSettings.contactEmail || 'support@playdock.top';

  return (
    <LegalPageShell
      categories={categories}
      breadcrumbLabel={isZh ? '隐私政策' : 'Privacy Policy'}
      badgeText="PRIVACY & ADSENSE COMPLIANCE"
      title={isZh ? '隐私政策与 Cookie 声明' : 'Privacy Policy & Cookie Notice'}
      subtitle={
        isZh
          ? '生效日期：2026 年 12 月 · 适用于 playdock.top 及其关联子域名服务'
          : 'Effective December 2026 · Applies to playdock.top and associated subdomains'
      }
    >
      {isZh ? (
        <>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. 我们收集与存储的信息</h2>
            <p>
              游舱 PlayDock 无需玩家注册即可畅玩全部公开网页游戏。我们仅在必要范围内处理以下信息：
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">浏览器本地偏好（Local Storage &amp; Cookie）：</strong>
                用于保存您的语言选择（<code className="font-mono text-xs">playdock_lang</code>）、隐私同意状态（
                <code className="font-mono text-xs">playdock_consent_v1</code>）、收藏夹与最近游玩历史。这些数据保存在您的本地设备，不会用于个人身份识别。
              </li>
              <li>
                <strong className="text-foreground">交互统计与报错工单：</strong>
                当您点击游玩、给游戏评分或提交异常反馈时，后端会记录匿名的游玩次数/评分均值，或在提交报错时记录您自愿填写的问题描述及浏览器 User-Agent 用于排查兼容性问题。
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">
              2. Google AdSense 与第三方广告 Cookie 声明
            </h2>
            <p>
              为了维持网站免费运营，我们可能接入 <strong className="text-foreground">Google AdSense</strong>{' '}
              展示广告，同时第三方分发商（如 GameDistribution HTML5 SDK）亦可能在游戏内提供广告支持：
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                包括 Google 在内的第三方供应商会使用 Cookie（例如 DoubleClick DART Cookie），根据用户此前访问{' '}
                <strong className="text-foreground">playdock.top</strong> 或互联网上其他网站的记录向其投放广告。
              </li>
              <li>
                Google 对广告 Cookie 的使用，使其及合作伙伴能够根据您在本网站和/或互联网上其他网站的访问情况投放广告。
              </li>
              <li>
                您可以随时通过页面底部的隐私弹窗选择「仅必要 Cookie」（将自动请求非个性化广告），或访问{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline"
                >
                  Google 广告设置
                </a>{' '}
                以及{' '}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline"
                >
                  aboutads.info
                </a>{' '}
                停用个性化广告。
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. 流量统计与第三方游戏嵌入</h2>
            <p>
              我们可能通过 Google Tag Manager (GTM) 加载分析标签（如启用 IP 匿名化的 Google Analytics 4）以统计页面访问趋势与游戏加载性能，并借助 Cloudflare 提供网络安全与边缘缓存。部分外部游戏由 GameDistribution 等第三方平台直接托管，其在独立 iframe 中的隐私实践受对应提供方隐私条款约束。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">4. 儿童隐私与您的权利</h2>
            <p>
              PlayDock 不会主动收集 13 周岁以下儿童的个人身份信息。根据适用隐私法规（如 GDPR / CCPA），您有权请求查询、更正或删除您通过反馈表单提供的任何数据，或随时清除浏览器本地存储。如有隐私相关问题，请通过{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>{' '}
              或{' '}
              <Link
                href={localizeHref('/contact', locale)}
                className="font-semibold text-primary underline"
              >
                联系页面
              </Link>{' '}
              与我们联络。
            </p>
          </section>
        </>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. Information We Collect</h2>
            <p>
              PlayDock lets you play browser games without creating an account. We minimize data collection to what is needed to operate the portal safely:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">Local Storage &amp; Essential Cookies:</strong>{' '}
                Your language selection (<code className="font-mono text-xs">playdock_lang</code>), cookie preference (<code className="font-mono text-xs">playdock_consent_v1</code>), favorite bookmarks, and recently played list are stored locally in your browser.
              </li>
              <li>
                <strong className="text-foreground">Gameplay Telemetry &amp; Issue Reports:</strong>{' '}
                Aggregate play counters and star ratings are stored anonymously. If you submit a broken-game report, we store your problem description and browser User-Agent string solely to diagnose compatibility bugs.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">
              2. Google AdSense &amp; Third-Party Advertising Cookies
            </h2>
            <p>
              To keep PlayDock free for players, we use <strong className="text-foreground">Google AdSense</strong> and partner with licensed HTML5 networks such as GameDistribution:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to{' '}
                <strong className="text-foreground">playdock.top</strong> or other websites.
              </li>
              <li>
                Google&apos;s use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet.
              </li>
              <li>
                You can select &ldquo;Essential Only&rdquo; in our privacy banner to request non-personalized ads, or opt out of personalized advertising anytime via{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline"
                >
                  Google Ads Settings
                </a>{' '}
                or{' '}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline"
                >
                  aboutads.info
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. Analytics &amp; Embedded Games</h2>
            <p>
              We may load Google Tag Manager (GTM) to manage analytics tags such as Google Analytics 4 with IP anonymization to monitor site speed and game popularity, along with Cloudflare for DDoS mitigation and TLS delivery. Third-party games embedded from GameDistribution run inside isolated frames governed by their respective privacy policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">4. Children&apos;s Privacy &amp; Your Rights</h2>
            <p>
              PlayDock does not knowingly collect personally identifiable information from children under 13. Depending on your jurisdiction (GDPR / CCPA), you may request access to or deletion of any support report data by emailing{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>{' '}
              or visiting our{' '}
              <Link
                href={localizeHref('/contact', locale)}
                className="font-semibold text-primary underline"
              >
                Contact page
              </Link>
              .
            </p>
          </section>
        </>
      )}
    </LegalPageShell>
  );
}
