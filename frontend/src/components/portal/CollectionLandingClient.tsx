'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Category, Game, SiteSettings } from '@/lib/types';
import { localizeCategory } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { usePlayerStore } from '@/lib/player-store';
import { DockIcon } from '@/components/icons/PlayDockIcons';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CrazySidebar } from '@/components/portal/CrazySidebar';
import { MobileBottomNav } from '@/components/portal/MobileBottomNav';
import { PortalFooter } from '@/components/portal/PortalFooter';
import { GameCard } from '@/components/portal/GameCard';
import { AdSlot } from '@/components/monetization/AdSlot';
import { COLLECTIONS, type CollectionDef } from '@/lib/collections';

interface CollectionLandingClientProps {
  collection: CollectionDef;
  games: Game[];
  total: number;
  categories: Category[];
  siteSettings: SiteSettings;
}

export function CollectionLandingClient({
  collection,
  games,
  total,
  categories,
  siteSettings,
}: CollectionLandingClientProps) {
  const { locale, dict, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const { hydrated, isFavorite, toggleFavorite } = usePlayerStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const isChristmas = collection.theme === 'christmas';

  const title = isZh ? collection.h1Zh : collection.h1En;
  const kicker = isZh ? collection.kickerZh : collection.kickerEn;
  const intro = isZh ? collection.introZh : collection.introEn;
  const highlights = isZh ? collection.highlightsZh : collection.highlightsEn;
  const faqs = isZh ? collection.faqsZh : collection.faqsEn;

  const relatedCollections = COLLECTIONS.filter((c) => collection.related.includes(c.slug));
  const linkedCategories = categories.filter((c) => collection.categories.includes(c.slug));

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
          activeCategory=""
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
              <span className="truncate font-semibold text-foreground">{title}</span>
            </nav>

            {/* Hero */}
            <section
              className={`relative mb-6 overflow-hidden rounded-2xl border p-5 sm:p-7 ${
                isChristmas
                  ? 'border-[#1F5D4C]/50 bg-[linear-gradient(135deg,#0B1F1A_0%,#10312A_45%,#0A1A2E_100%)]'
                  : 'border-border bg-card/85'
              }`}
            >
              {isChristmas && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#E0332F] via-[#F5D06F] to-[#1F9E74]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -right-6 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(245,208,111,0.22),transparent_66%)]"
                  />
                </>
              )}

              <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        isChristmas
                          ? 'bg-[#E0332F]/20 text-[#FF9C99] ring-1 ring-[#E0332F]/35'
                          : 'bg-primary/15 text-primary'
                      }`}
                    >
                      {kicker}
                    </span>
                    {isChristmas && (
                      <span className="rounded-md bg-[#1F9E74]/18 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#7BE3BE] ring-1 ring-[#1F9E74]/35">
                        {isZh ? '节日限定合集' : 'SEASONAL COLLECTION'}
                      </span>
                    )}
                  </div>

                  <h1
                    className={`font-display text-2xl font-extrabold tracking-tight sm:text-3xl ${
                      isChristmas ? 'text-white' : 'text-foreground'
                    }`}
                  >
                    {title}
                  </h1>

                  <p
                    className={`max-w-3xl text-sm leading-relaxed ${
                      isChristmas ? 'text-[#BFD8CE]' : 'text-muted-foreground'
                    }`}
                  >
                    {intro[0]}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
                  <div
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
                      isChristmas
                        ? 'border-[#1F9E74]/40 bg-black/25 text-[#BFD8CE]'
                        : 'border-border bg-background text-muted-foreground'
                    }`}
                  >
                    <span
                      className={`font-mono font-extrabold tabular-nums ${
                        isChristmas ? 'text-[#F5D06F]' : 'text-primary'
                      }`}
                    >
                      {total}
                    </span>
                    <span>{isZh ? '款可玩游戏' : 'Playable Games'}</span>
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

            {/* Game grid — server-rendered links so crawlers see every title */}
            {games.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                <p className="font-display text-base font-bold text-foreground">
                  {isZh ? '这个合集暂时没有游戏' : 'No games in this collection yet'}
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {isZh
                    ? '可以先回到首页浏览其它分类，或稍后再来看看。'
                    : 'Browse the homepage categories in the meantime, or check back shortly.'}
                </p>
                <Link
                  href={localizePath('/')}
                  className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white"
                >
                  {dict.nav.home}
                </Link>
              </div>
            ) : (
              <section aria-label={title}>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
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
            )}

            {/* Editorial copy + highlights */}
            <section className="mt-8 grid grid-cols-1 gap-6 rounded-2xl border border-border/80 bg-card/70 p-5 sm:p-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? `关于${title}` : `About ${title}`}
                </h2>
                {intro.slice(1).map((paragraph) => (
                  <p key={paragraph} className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {paragraph}
                  </p>
                ))}
              </div>

              <div className="space-y-3 lg:col-span-5">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? '游玩要点' : 'What to Expect'}
                </h2>
                <ul className="space-y-2">
                  {highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground sm:text-sm"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Internal links: sibling collections + genre hubs */}
            <section className="mt-6 grid grid-cols-1 gap-6 rounded-2xl border border-border/80 bg-card/70 p-5 sm:p-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? '更多合集' : 'More Collections'}
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {isZh
                    ? '按不同维度挑游戏：想找免安装的、能在手机上玩的、或者高分口碑作品。'
                    : 'Pick games by a different angle — no-install, mobile-friendly, or top-rated.'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {relatedCollections.map((peer) => {
                    const peerHref =
                      peer.slug === 'christmas-games'
                        ? '/christmas-games'
                        : `/collections/${encodeURIComponent(peer.slug)}`;
                    return (
                      <Link
                        key={peer.slug}
                        href={localizePath(peerHref)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                      >
                        <span>{isZh ? peer.h1Zh : peer.h1En}</span>
                      </Link>
                    );
                  })}
                </div>

                {linkedCategories.length > 0 && (
                  <>
                    <h3 className="pt-2 font-display text-sm font-extrabold text-foreground">
                      {isZh ? '相关分类频道' : 'Related Genre Hubs'}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {linkedCategories.map((cat) => {
                        const cLoc = localizeCategory(cat, locale);
                        return (
                          <Link
                            key={cat.id}
                            href={localizePath(`/category/${encodeURIComponent(cat.slug)}`)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                          >
                            <span>{cLoc.name}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {cat.publishedCount}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2.5 lg:col-span-7">
                <h2 className="font-display text-base font-extrabold text-foreground">
                  {isZh ? '常见问题' : 'Frequently Asked Questions'}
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
        onOpenCategories={() => setMobileSidebarOpen(true)}
        activeCategory=""
      />
    </div>
  );
}
