'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Category, Game, SiteSettings } from '@/lib/types';
import { usePlayerStore } from '@/lib/player-store';
import { localizeCategory } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import {
  DockIcon,
  pickCategoryDockIcon,
  pickCategoryHardwareColor,
} from '@/components/icons/PlayDockIcons';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CrazySidebar } from '@/components/portal/CrazySidebar';
import { MobileBottomNav } from '@/components/portal/MobileBottomNav';
import { GameCard } from '@/components/portal/GameCard';
import { PortalFooter } from '@/components/portal/PortalFooter';
import { AdSlot } from '@/components/monetization/AdSlot';

export interface CategoryFaqItem {
  q: string;
  a: string;
}

function buildVisiblePages(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 12) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

interface CategoryHubClientProps {
  category: Category;
  categories: Category[];
  games: Game[];
  total: number;
  page: number;
  totalPages: number;
  touchReadyCount: number;
  siteSettings: SiteSettings;
  faqs: CategoryFaqItem[];
}

export function CategoryHubClient({
  category,
  categories,
  games,
  total,
  page,
  totalPages,
  touchReadyCount,
  siteSettings,
  faqs,
}: CategoryHubClientProps) {
  const { locale, dict, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const { hydrated, favorites, isFavorite, toggleFavorite } = usePlayerStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const catLoc = localizeCategory(category, locale);
  const iconName = pickCategoryDockIcon(category.slug);
  const hwColor = pickCategoryHardwareColor(category.slug);
  const peerCategories = categories.filter((c) => c.slug !== category.slug && c.publishedCount > 0);
  const pageHref = (targetPage: number) =>
    localizePath(
      targetPage <= 1
        ? `/category/${encodeURIComponent(category.slug)}`
        : `/category/${encodeURIComponent(category.slug)}/page/${targetPage}`,
    );

  function handleToggleSidebar() {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  }

  return (
    <div className="deck-grid-bg min-h-[100dvh] bg-background text-foreground">
      <PortalHeader
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
      />

      <div className="flex w-full">
        <CrazySidebar
          categories={categories}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          activeCategory={category.slug}
        />

        <main
          id="main-content"
          className="min-w-0 flex-1 px-3.5 pt-3 pb-24 sm:px-5 lg:pt-3 lg:pr-7 lg:pb-16 lg:pl-5 2xl:pr-9"
        >
          <div className="w-full">
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              className="mb-3 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Link href={localizePath('/')} className="font-semibold text-foreground hover:text-primary">
                {dict.nav.home}
              </Link>
              <DockIcon name="chevron-right" className="h-3 w-3 opacity-60" />
              <span className="truncate font-semibold text-foreground">{catLoc.name}</span>
            </nav>

            {/* Category Hero Banner */}
            <section className="mb-6 rounded-2xl border border-border bg-card/85 p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background"
                      style={{ color: hwColor }}
                    >
                      <DockIcon name={iconName} className="h-5 w-5" />
                    </span>
                    <span className="rounded-md bg-primary/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary">
                      {isZh ? '精选频道合集' : 'CURATED GENRE HUB'}
                    </span>
                  </div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                    {isZh ? `${catLoc.name}在线免费小游戏` : `Free ${catLoc.name} Browser Games`}
                  </h1>
                  <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                    {catLoc.description ||
                      (isZh
                        ? `在游舱 PlayDock 畅玩精选 ${catLoc.name} HTML5 与 WebGL 游戏，免下载安装、支持桌面端与触屏设备即开即玩。`
                        : `Play curated ${catLoc.name} HTML5 and WebGL games free in your browser on PlayDock with zero downloads and cross-origin sandbox protection.`)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs">
                    <span className="font-mono font-extrabold text-primary tabular-nums">{total}</span>
                    <span className="text-muted-foreground">
                      {isZh ? '款可玩游戏' : 'Playable Games'}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs">
                    <DockIcon name="mobile" className="h-3.5 w-3.5 text-signal" />
                    <span className="font-mono font-extrabold text-signal tabular-nums">
                      {touchReadyCount}
                    </span>
                    <span className="text-muted-foreground">
                      {isZh ? '款适配触屏' : 'Touch Ready'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <AdSlot
              enabled={siteSettings.adsenseEnabled}
              clientId={siteSettings.adsenseClientId}
              slot={siteSettings.adsenseSlotCategoryTop}
              format="horizontal"
            />

            {/* Crawlable Game Wall */}
            {games.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                <p className="font-display text-base font-bold text-foreground">
                  {dict.home.emptyTitle}
                </p>
                <Link
                  href={localizePath('/')}
                  className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-xs font-extrabold text-white"
                >
                  {dict.home.viewAllGames}
                </Link>
              </div>
            ) : (
              <>
                <section aria-label={catLoc.name}>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 min-[1800px]:grid-cols-7 min-[2250px]:grid-cols-8">
                    {games.map((game) => (
                      <GameCard
                        key={game.id}
                        game={game}
                        favorited={hydrated && isFavorite(game.slug)}
                        onToggleFavorite={toggleFavorite}
                      />
                    ))}
                  </div>
                </section>

                {totalPages > 1 && (
                  <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
                    {page > 1 ? (
                      <Link
                        href={pageHref(page - 1)}
                        className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary"
                      >
                        <DockIcon name="chevron-left" className="h-4 w-4" />
                        <span>{dict.home.prevPage}</span>
                      </Link>
                    ) : (
                      <span className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-muted-foreground opacity-40">
                        <DockIcon name="chevron-left" className="h-4 w-4" />
                        <span>{dict.home.prevPage}</span>
                      </span>
                    )}

                    <div className="hidden flex-wrap items-center justify-center gap-1 sm:flex">
                      {buildVisiblePages(page, totalPages).map((item, idx) =>
                        item === 'ellipsis' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 font-mono text-xs text-muted-foreground"
                          >
                            …
                          </span>
                        ) : (
                          <Link
                            key={item}
                            href={pageHref(item)}
                            aria-current={item === page ? 'page' : undefined}
                            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 font-mono text-xs font-bold tabular-nums transition-colors ${
                              item === page
                                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                : 'border-border bg-card text-foreground hover:border-primary hover:text-primary'
                            }`}
                          >
                            {item}
                          </Link>
                        ),
                      )}
                    </div>

                    <span className="px-2.5 font-mono text-xs font-semibold tabular-nums text-muted-foreground sm:hidden">
                      {dict.home.pageInfo(page, totalPages)}
                    </span>

                    {page < totalPages ? (
                      <Link
                        href={pageHref(page + 1)}
                        className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary"
                      >
                        <span>{dict.home.nextPage}</span>
                        <DockIcon name="chevron-right" className="h-4 w-4" />
                      </Link>
                    ) : (
                      <span className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-muted-foreground opacity-40">
                        <span>{dict.home.nextPage}</span>
                        <DockIcon name="chevron-right" className="h-4 w-4" />
                      </span>
                    )}
                  </nav>
                )}
              </>
            )}

            {/* Peer Genre Cross-Links & Genre FAQ */}
            <section className="mt-10 grid grid-cols-1 gap-6 rounded-2xl border border-border/80 bg-card/70 p-5 sm:p-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? '探索更多游戏分类频道' : 'Explore More Game Genres'}
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {isZh
                    ? '所有分类频道均支持免下载即点即玩，点击直达对应专区的全部可玩游戏。'
                    : 'Every genre hub offers instant-launch browser gameplay with zero downloads across desktop and mobile.'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {peerCategories.map((peer) => {
                    const pLoc = localizeCategory(peer, locale);
                    return (
                      <Link
                        key={peer.id}
                        href={localizePath(`/category/${encodeURIComponent(peer.slug)}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                      >
                        <span>{pLoc.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {peer.publishedCount}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 lg:col-span-7">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? `${catLoc.name}专区常见问题` : `${catLoc.name} Games FAQ`}
                </h2>
                {faqs.map((item) => (
                  <details
                    key={item.q}
                    className="group rounded-xl border border-border/80 bg-background/80 px-4 py-3 text-xs sm:text-sm"
                  >
                    <summary className="cursor-pointer list-none font-semibold text-foreground marker:hidden">
                      <span className="flex items-center justify-between gap-3">
                        <span>{item.q}</span>
                        <DockIcon
                          name="chevron-right"
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 group-open:text-primary"
                        />
                      </span>
                    </summary>
                    <p className="mt-2 leading-relaxed text-muted-foreground">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>

            <PortalFooter categories={categories} />
          </div>
        </main>
      </div>

      <MobileBottomNav
        activeCategory={category.slug}
        savedCount={hydrated ? favorites.length : 0}
        onOpenCategories={() => setMobileSidebarOpen(true)}
      />
    </div>
  );
}
