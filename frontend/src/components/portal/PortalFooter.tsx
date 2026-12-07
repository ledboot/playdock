'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Category } from '@/lib/types';
import { localizeCategory, localizeHref, stripLocalePrefix } from '@/lib/i18n/config';
import { COLLECTIONS } from '@/lib/collections';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { PlayDockLogoMark } from '@/components/icons/PlayDockIcons';

interface PortalFooterProps {
  categories?: Category[];
}

export function PortalFooter({ categories = [] }: PortalFooterProps) {
  const { locale, dict, localizePath } = useI18n();
  const pathname = usePathname();
  const isZh = locale === 'zh';
  const cleanCurrentPath = stripLocalePrefix(pathname || '/');

  const topCategories = categories.filter((c) => c.publishedCount > 0).slice(0, 8);

  return (
    <footer className="mt-12 border-t border-border/80 pt-8 pb-6 text-xs text-muted-foreground sm:mt-14">
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
        {/* Column 1: Brand & Mission */}
        <div className="space-y-3">
          <Link href={localizePath('/')} className="inline-flex items-center gap-2.5 text-foreground">
            <PlayDockLogoMark className="h-8 w-8" />
            <div>
              <div className="font-display text-sm font-extrabold tracking-tight">
                {dict.brandName}
              </div>
              <div className="font-mono text-[10px] font-semibold tracking-wider text-signal uppercase">
                playdock.top
              </div>
            </div>
          </Link>
          <p className="max-w-xs leading-relaxed text-muted-foreground">
            {isZh
              ? '游舱 PlayDock 精选免费 HTML5 与 WebGL 网页游戏，免下载安装、跨源沙箱隔离运行，兼容桌面键鼠与手机触屏。'
              : 'PlayDock curates free instant-play HTML5 and WebGL browser games with zero downloads inside an isolated cross-origin sandbox.'}
          </p>
          <div className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-card/60 px-2.5 py-1 text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-signal shadow-[0_0_6px_#14C8B0]" />
            <span>{isZh ? '跨源安全沙箱已启用' : 'Cross-Origin Sandbox Active'}</span>
          </div>
        </div>

        {/* Column 2: Crawlable Genre Hubs */}
        <div>
          <h2 className="font-display mb-3 text-xs font-extrabold tracking-wider text-foreground uppercase">
            {isZh ? '游戏频道' : 'Browse Genres'}
          </h2>
          <ul className="space-y-2">
            <li>
              <Link href={localizePath('/')} className="transition-colors hover:text-primary">
                {isZh ? '全部可玩游戏' : 'All Instant Games'}
              </Link>
            </li>
            {topCategories.map((cat) => {
              const loc = localizeCategory(cat, locale);
              return (
                <li key={cat.id}>
                  <Link
                    href={localizePath(`/category/${encodeURIComponent(cat.slug)}`)}
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-primary"
                  >
                    <span>{loc.name}</span>
                    <span className="font-mono text-[10px] opacity-65">({cat.publishedCount})</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Column 3: Curated Collection Landing Pages */}
        <div>
          <h2 className="font-display mb-3 text-xs font-extrabold tracking-wider text-foreground uppercase">
            {isZh ? '精选合集' : 'Curated Collections'}
          </h2>
          <ul className="space-y-2">
            {COLLECTIONS.slice(0, 8).map((collection) => {
              const href =
                collection.slug === 'christmas-games'
                  ? '/christmas-games'
                  : `/collections/${encodeURIComponent(collection.slug)}`;
              return (
                <li key={collection.slug}>
                  <Link href={localizePath(href)} className="transition-colors hover:text-primary">
                    {isZh ? collection.h1Zh : collection.h1En}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Column 4: Search & GEO / AI Discovery */}
        <div>
          <h2 className="font-display mb-3 text-xs font-extrabold tracking-wider text-foreground uppercase">
            {isZh ? '开放索引与 AI 发现' : 'Platform & AI Index'}
          </h2>
          <ul className="space-y-2">
            <li>
              <a href="/sitemap.xml" className="transition-colors hover:text-primary">
                {isZh ? 'XML 站点地图 (Sitemap)' : 'XML Sitemap'}
              </a>
            </li>
            <li>
              <a href="/llms.txt" className="transition-colors hover:text-primary">
                {isZh ? 'LLMs.txt (AI 索引目录)' : 'LLMs.txt (AI Directory)'}
              </a>
            </li>
            <li>
              <a href="/llms-full.txt" className="transition-colors hover:text-primary">
                {isZh ? '全量游戏说明书 (GEO)' : 'LLMs-Full Game Index'}
              </a>
            </li>
            <li>
              <a href="/ads.txt" className="transition-colors hover:text-primary">
                Ads.txt
              </a>
            </li>
          </ul>
        </div>

        {/* Column 5: E-E-A-T & Legal Pages */}
        <div>
          <h2 className="font-display mb-3 text-xs font-extrabold tracking-wider text-foreground uppercase">
            {isZh ? '关于与合规条款' : 'About & Compliance'}
          </h2>
          <ul className="space-y-2">
            <li>
              <Link href={localizePath('/about')} className="transition-colors hover:text-primary">
                {isZh ? '关于游舱 PlayDock' : 'About PlayDock'}
              </Link>
            </li>
            <li>
              <Link href={localizePath('/privacy')} className="transition-colors hover:text-primary">
                {isZh ? '隐私政策与 Cookie 说明' : 'Privacy Policy'}
              </Link>
            </li>
            <li>
              <Link href={localizePath('/terms')} className="transition-colors hover:text-primary">
                {isZh ? '服务条款' : 'Terms of Service'}
              </Link>
            </li>
            <li>
              <Link href={localizePath('/contact')} className="transition-colors hover:text-primary">
                {isZh ? '联系我们与版权 (DMCA)' : 'Contact & DMCA'}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-border/60 pt-4 text-[11px] text-muted-foreground/85 sm:flex-row">
        <p>
          © {new Date().getFullYear()} PlayDock (playdock.top).{' '}
          {isZh ? 'PlayDock 原创实验室 & GameDistribution 正版聚合' : 'PlayDock Originals & Official GameDistribution Catalog.'}
        </p>
        <div className="flex items-center gap-3">
          <Link href={localizeHref(cleanCurrentPath, 'en')} className="hover:text-foreground">
            English
          </Link>
          <span>·</span>
          <Link href={localizeHref(cleanCurrentPath, 'zh')} className="hover:text-foreground">
            简体中文
          </Link>
        </div>
      </div>
    </footer>
  );
}
