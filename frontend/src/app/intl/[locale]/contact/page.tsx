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
  const alternates = buildBilingualAlternates('/contact', locale);
  const isZh = locale === 'zh';

  const title = isZh
    ? '联系我们、开发者投稿与 DMCA 声明'
    : 'Contact, Developer Submissions & DMCA';
  const description = isZh
    ? '联系游舱 PlayDock 运营团队：反馈故障游戏、提交原创 HTML5 游戏作品或发起 DMCA 版权撤下请求。'
    : 'Contact the PlayDock team for broken game reports, HTML5 developer submissions, partnerships, or DMCA copyright notices.';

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

export default async function ContactPage({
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
      breadcrumbLabel={isZh ? '联系与 DMCA' : 'Contact & DMCA'}
      badgeText="SUPPORT · SUBMISSIONS · DMCA"
      title={isZh ? '联系我们与版权声明 (DMCA)' : 'Contact, Submissions & DMCA Policy'}
      subtitle={
        isZh
          ? '玩家故障反馈、独立游戏上架合作及版权方合规通知通道。'
          : 'Direct support channels for players, indie HTML5 developers, and copyright holders.'
      }
    >
      {isZh ? (
        <>
          <section className="rounded-xl border border-border bg-background/70 p-4">
            <h2 className="font-display text-base font-bold text-foreground">官方联系邮箱</h2>
            <p className="mt-1">
              运营与技术支持邮箱：{' '}
              <a href={`mailto:${email}`} className="font-mono text-sm font-bold text-signal underline">
                {email}
              </a>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              常规反馈与版权通知通常在 24–48 小时内响应处理。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. 玩家游戏故障反馈</h2>
            <p>
              如发现某款游戏无法加载、黑屏或按键无响应，最快捷的方式是在对应游戏剧场页控制栏点击「报错反馈」，工单会直达运营待处理队列；您也可以在{' '}
              <Link
                href={localizeHref('/', locale)}
                className="font-semibold text-primary underline"
              >
                游戏大厅
              </Link>{' '}
              浏览其他可用作品。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">2. HTML5 / WebGL 开发者投稿</h2>
            <p>
              欢迎独立游戏开发者投递原创 HTML5、Construct 3、Phaser 或 Unity WebGL 游戏包。请附带游戏试玩链接或 ZIP 说明、屏幕比例（推荐 16:9 横屏或自适应）与触屏适配情况邮件至{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>
              ，审核通过后将在独立安全沙箱上线展示。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. DMCA 版权撤下流程</h2>
            <p>
              如果您是版权所有者并认为 playdock.top 上的某项内容侵犯了您的著作权，请发送包含以下要素的正式通知至{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>
              ：
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>受版权保护作品的权属说明与原始证明链接；</li>
              <li>涉事内容在 playdock.top 的精确 URL（例如 `/games/...`）；</li>
              <li>您的姓名、机构及有效联系方式；</li>
              <li>声明您有充分理由相信该使用未获版权方授权的诚信陈述。</li>
            </ul>
          </section>
        </>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-background/70 p-4">
            <h2 className="font-display text-base font-bold text-foreground">Direct Support Email</h2>
            <p className="mt-1">
              General Support, Partnerships &amp; DMCA:{' '}
              <a href={`mailto:${email}`} className="font-mono text-sm font-bold text-signal underline">
                {email}
              </a>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Standard inquiries and takedown notices are typically reviewed within 24–48 hours.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">1. Broken Game Reports</h2>
            <p>
              For the fastest fix on a frozen canvas or broken link, click &ldquo;Report Issue&rdquo; right inside the game theater control bar. Reports route immediately to our admin triage queue, or return to the{' '}
              <Link
                href={localizeHref('/', locale)}
                className="font-semibold text-primary underline"
              >
                Game Catalog
              </Link>{' '}
              for other verified titles.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">2. Indie Developer Submissions</h2>
            <p>
              Building an HTML5, Construct 3, Phaser, or WebGL game? Email a playable demo or ZIP package overview (plus aspect ratio and mobile touch support details) to{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>{' '}
              for inclusion in PlayDock&apos;s sandboxed showcase.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground">3. DMCA Copyright Takedown Policy</h2>
            <p>
              If you believe content accessible on playdock.top infringes your copyright, please email a written notice to{' '}
              <a href={`mailto:${email}`} className="font-semibold text-signal underline">
                {email}
              </a>{' '}
              containing:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Identification of the copyrighted work claimed to have been infringed;</li>
              <li>The exact URL on playdock.top (for example `/games/...`) where the material appears;</li>
              <li>Your full name, organization, and verifiable contact information;</li>
              <li>A good-faith statement that the disputed use is not authorized by the rights holder.</li>
            </ul>
          </section>
        </>
      )}
    </LegalPageShell>
  );
}
