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
  const alternates = buildBilingualAlternates('/terms', locale);
  const isZh = locale === 'zh';

  const title = isZh ? '服务条款' : 'Terms of Service';
  const description = isZh
    ? '游舱 PlayDock（playdock.top）服务条款：涵盖网页游戏使用规范、知识产权声明与免责条款。'
    : 'PlayDock (playdock.top) Terms of Service covering acceptable use, intellectual property rights, and external game embeds.';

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

export default async function TermsPage({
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
      breadcrumbLabel={isZh ? '服务条款' : 'Terms of Service'}
      badgeText="TERMS OF SERVICE"
      title={isZh ? '服务条款' : 'Terms of Service'}
      subtitle={
        isZh
          ? '访问或使用 playdock.top 即代表您同意遵守以下服务条款。'
          : 'By accessing or playing on playdock.top, you agree to these Terms of Service.'
      }
    >
      {isZh ? (
        <>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. 平台使用许可</h2>
            <p>
              游舱 PlayDock 授予您个人、非商业性的免费网页游玩许可。您不得对本平台、跨源沙箱或托管游戏包进行恶意爬取、拒绝服务攻击、逆向绕过广告 SDK 或自动化刷榜行为。
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">2. 知识产权与版权归属</h2>
            <p>
              PlayDock 网站界面、品牌标识与原创街机作品归 PlayDock Studio 所有；由 GameDistribution 或合作独立工作室授权展示的第三方 HTML5 游戏，其版权与商标均归各自开发者及发行商所有。如认为站内内容侵犯了您的合法权益，请查阅{' '}
              <Link
                href={localizeHref('/contact', locale)}
                className="font-semibold text-primary underline"
              >
                版权投诉 (DMCA) 指南
              </Link>
              。
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. 第三方内容与免责声明</h2>
            <p>
              本平台按「现状（AS IS）」提供免费即开即玩服务。对于第三方外部嵌入游戏服务器可能出现的中断、加载超时或兼容性差异，我们虽提供定期自动巡检，但不作绝对可用性担保。
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">4. 条款更新与联系方式</h2>
            <p>
              我们可能随功能升级修订本条款并在本页公布。如有疑问，请联系{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>
              。
            </p>
          </section>
        </>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. License &amp; Acceptable Use</h2>
            <p>
              PlayDock grants you a personal, non-commercial, revocable license to stream and play browser games hosted or embedded on playdock.top. Automated scraping of game bundles, score manipulation, DDoS interference, or tampering with embedded ad/SDK frames is prohibited.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">2. Intellectual Property</h2>
            <p>
              The PlayDock brand, interface, and PlayDock Original games are proprietary to PlayDock Studio. Licensed third-party HTML5/WebGL games displayed via GameDistribution or partner studios remain the intellectual property of their respective owners. See our{' '}
              <Link
                href={localizeHref('/contact', locale)}
                className="font-semibold text-primary underline"
              >
                Contact &amp; DMCA page
              </Link>{' '}
              for copyright takedown requests.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. Disclaimers</h2>
            <p>
              All services are provided &ldquo;AS IS&rdquo; without warranties of uninterrupted availability. While PlayDock performs automated embed health checks, third-party game servers may occasionally experience downtime outside our control.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">4. Changes &amp; Contact</h2>
            <p>
              We may revise these terms as platform capabilities evolve. Questions may be sent to{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>
              .
            </p>
          </section>
        </>
      )}
    </LegalPageShell>
  );
}
