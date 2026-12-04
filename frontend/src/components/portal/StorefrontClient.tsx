'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Category, Game, InputMode, SiteSettings } from '@/lib/types';
import { api } from '@/lib/api';
import { usePlayerStore } from '@/lib/player-store';
import { localizeCategory, localizeGame } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { AnimatedSwitch } from '@/components/spectrumui/animated-switch';
import {
  DockIcon,
  pickCategoryDockIcon,
  pickCategoryHardwareColor,
} from '@/components/icons/PlayDockIcons';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CrazySidebar, type QuickFeedMode } from '@/components/portal/CrazySidebar';
import { MobileBottomNav } from '@/components/portal/MobileBottomNav';
import { GameCard } from '@/components/portal/GameCard';
import { RecentFavoritesShelf } from '@/components/portal/RecentFavoritesShelf';
import { PortalFooter } from '@/components/portal/PortalFooter';
import { AdSlot } from '@/components/monetization/AdSlot';

gsap.registerPlugin(useGSAP);

type SortOption = 'popular' | 'newest' | 'rating' | 'plays';

const PAGE_SIZE = 28;

interface SwimlaneSectionProps {
  title: string;
  ariaLabel: string;
  icon: React.ReactNode;
  actionLabel: string;
  onAction: () => void;
  games: Game[];
  ranked?: boolean;
  hydrated: boolean;
  isFavorite: (slug: string) => boolean;
  onToggleFavorite: (slug: string) => boolean;
}

function SwimlaneSection({
  title,
  ariaLabel,
  icon,
  actionLabel,
  onAction,
  games,
  ranked = false,
  hydrated,
  isFavorite,
  onToggleFavorite,
}: SwimlaneSectionProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByOffset(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  }

  return (
    <section aria-label={ariaLabel} className="mb-7 sm:mb-9">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display flex min-w-0 items-center gap-2 text-base font-extrabold text-foreground sm:text-xl">
          {icon}
          <span className="truncate">{title}</span>
        </h2>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1 sm:max-lg:flex">
            <button
              type="button"
              onClick={() => scrollByOffset(-1)}
              aria-label={`Scroll ${title} left`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <DockIcon name="chevron-left" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByOffset(1)}
              aria-label={`Scroll ${title} right`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <DockIcon name="chevron-right" className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onAction}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-transparent px-2.5 text-xs font-bold text-primary transition-colors hover:border-primary/30 hover:bg-primary/10"
          >
            <span>{actionLabel}</span>
            <DockIcon name="chevron-right" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3.5 pb-1 sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:grid-cols-6 lg:gap-3.5 lg:overflow-visible lg:px-0 lg:pb-0 min-[1850px]:grid-cols-7"
      >
        {games.map((g, idx) => (
          <div
            key={g.id}
            className={`w-[66vw] max-w-[250px] shrink-0 snap-start sm:w-[230px] lg:w-auto lg:max-w-none ${
              idx >= 6 ? 'lg:hidden min-[1850px]:block' : ''
            }`}
          >
            <GameCard
              game={g}
              rank={ranked ? idx + 1 : undefined}
              favorited={hydrated && isFavorite(g.slug)}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

interface StorefrontClientProps {
  initialCategories: Category[];
  initialFeatured: Game[];
  initialGames: Game[];
  initialTotal: number;
  initialTotalPages: number;
  initialQuery?: string;
  initialCategory?: string;
  initialTag?: string;
  siteSettings?: SiteSettings;
}

export function StorefrontClient({
  initialCategories,
  initialFeatured,
  initialGames,
  initialTotal,
  initialTotalPages,
  initialQuery = '',
  initialCategory = 'all',
  initialTag = '',
  siteSettings,
}: StorefrontClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, dict } = useI18n();
  const isZh = locale === 'zh';
  const { hydrated, recent, favorites, isFavorite, toggleFavorite, clearRecent } = usePlayerStore();

  const mainScopeRef = useRef<HTMLElement>(null);
  const heroCardRef = useRef<HTMLAnchorElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroGlowRef = useRef<HTMLDivElement>(null);
  const wallGridRef = useRef<HTMLDivElement>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [activeFeed, setActiveFeed] = useState<QuickFeedMode>('home');
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedTag, setSelectedTag] = useState(initialTag);
  const [providerFilter, setProviderFilter] = useState('all');
  const [mobileOnly, setMobileOnly] = useState(false);
  const [inputMode, setInputMode] = useState<'' | InputMode>('');
  const [sort, setSort] = useState<SortOption>('popular');
  const [page, setPage] = useState(1);

  const [shelfTab, setShelfTab] = useState<'recent' | 'favorites'>('recent');
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [featuredGames, setFeaturedGames] = useState<Game[]>(initialFeatured);

  const [games, setGames] = useState<Game[]>(initialGames);
  const [totalGames, setTotalGames] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    if (initialCategories.length > 0 && initialFeatured.length > 0) return;
    Promise.all([api.getCategories(), api.getFeaturedGames()])
      .then(([catRes, featRes]) => {
        setCategories(catRes.items);
        setFeaturedGames(featRes.items);
      })
      .catch(() => {});
  }, [initialCategories.length, initialFeatured.length]);

  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    const cat = searchParams.get('category') ?? 'all';
    const tag = searchParams.get('tag') ?? '';
    const feed = (searchParams.get('feed') as QuickFeedMode | null) ?? 'home';
    setSearchQuery(q);
    setSelectedCategory(cat);
    setSelectedTag(tag);
    applyFeedPreset(feed, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function applyFeedPreset(mode: QuickFeedMode, resetCat = true) {
    setActiveFeed(mode);
    if (resetCat) {
      setSelectedCategory('all');
      setSelectedTag('');
    }
    setPage(1);
    switch (mode) {
      case 'trending':
        setSort('plays');
        setMobileOnly(false);
        setProviderFilter('all');
        break;
      case 'newest':
        setSort('newest');
        setMobileOnly(false);
        setProviderFilter('all');
        break;
      case 'mobile':
        setSort('popular');
        setMobileOnly(true);
        setProviderFilter('all');
        break;
      case 'gamedist':
        setSort('popular');
        setMobileOnly(false);
        setProviderFilter('gamedistribution');
        break;
      case 'originals':
        setSort('popular');
        setMobileOnly(false);
        setProviderFilter('local');
        break;
      case 'home':
      default:
        setSort('popular');
        setMobileOnly(false);
        setProviderFilter('all');
        break;
    }
  }

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      if (
        initialGames.length > 0 &&
        activeFeed === 'home' &&
        !searchQuery &&
        selectedCategory === 'all' &&
        !selectedTag
      ) {
        return;
      }
    }

    let active = true;
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(() => {
      api
        .listPublicGames({
          q: searchQuery.trim() || undefined,
          category: selectedCategory,
          tag: selectedTag || undefined,
          provider: providerFilter,
          mobileOnly,
          inputMode: inputMode || undefined,
          sort,
          page,
          pageSize: PAGE_SIZE,
        })
        .then((res) => {
          if (!active) return;
          setGames(res.items);
          setTotalGames(res.total);
          setTotalPages(res.totalPages);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : dict.home.loadError);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, searchQuery ? 180 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    searchQuery,
    selectedCategory,
    selectedTag,
    providerFilter,
    mobileOnly,
    inputMode,
    sort,
    page,
    activeFeed,
    dict.home.loadError,
    initialGames.length,
  ]);

  const isPureHome =
    activeFeed === 'home' &&
    !searchQuery.trim() &&
    selectedCategory === 'all' &&
    !selectedTag &&
    !mobileOnly &&
    !inputMode &&
    providerFilter === 'all' &&
    page === 1;

  // GSAP 1: Console Boot Hero Choreography + Interactive Cursor Glare Parallax
  useGSAP(
    () => {
      if (!isPureHome) return;
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.fromTo(
          '[data-hero-main]',
          { opacity: 0, scale: 0.985, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.48, clearProps: 'transform' },
        )
          .fromTo(
            '[data-hero-copy] > *',
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.36, stagger: 0.055, clearProps: 'transform' },
            '-=0.28',
          )
          .fromTo(
            '[data-hero-side-item]',
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.34, stagger: 0.045, clearProps: 'transform' },
            '-=0.3',
          );
      });

      mm.add('(prefers-reduced-motion: no-preference) and (pointer: fine)', () => {
        const card = heroCardRef.current;
        const img = heroImgRef.current;
        const glow = heroGlowRef.current;
        if (!card || !img || !glow) return;

        const imgX = gsap.quickTo(img, 'x', { duration: 0.45, ease: 'power2.out' });
        const imgY = gsap.quickTo(img, 'y', { duration: 0.45, ease: 'power2.out' });
        const imgScale = gsap.quickTo(img, 'scale', { duration: 0.45, ease: 'power2.out' });
        const glowX = gsap.quickTo(glow, 'xPercent', { duration: 0.35, ease: 'power2.out' });
        const glowY = gsap.quickTo(glow, 'yPercent', { duration: 0.35, ease: 'power2.out' });

        const onMove = (e: PointerEvent) => {
          const r = card.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5;
          const ny = (e.clientY - r.top) / r.height - 0.5;
          imgX(-nx * 14);
          imgY(-ny * 10);
          imgScale(1.045);
          glowX(nx * 50);
          glowY(ny * 50);
          gsap.to(glow, { opacity: 1, duration: 0.25 });
        };

        const onLeave = () => {
          imgX(0);
          imgY(0);
          imgScale(1);
          gsap.to(glow, { opacity: 0, duration: 0.3 });
        };

        card.addEventListener('pointermove', onMove);
        card.addEventListener('pointerleave', onLeave);
        return () => {
          card.removeEventListener('pointermove', onMove);
          card.removeEventListener('pointerleave', onLeave);
        };
      });
    },
    { scope: mainScopeRef, dependencies: [isPureHome] },
  );

  // GSAP 2: Game Wall Stagger Wave on Filter / Category / Page Change
  const gamesKey = games.map((g) => g.id).join(',');
  useGSAP(
    () => {
      if (loading || !wallGridRef.current) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tiles = wallGridRef.current?.querySelectorAll('[data-game-tile]');
        if (!tiles || tiles.length === 0) return;
        gsap.fromTo(
          tiles,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.02,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { dependencies: [gamesKey, loading] },
  );

  const heroPool = useMemo(() => {
    const combined = [...featuredGames];
    for (const g of games) {
      if (!combined.some((x) => x.id === g.id)) combined.push(g);
      if (combined.length >= 7) break;
    }
    return combined;
  }, [featuredGames, games]);

  const primaryHero = heroPool[0] ?? null;
  const primaryHeroLoc = primaryHero ? localizeGame(primaryHero, locale) : null;
  const bentoSideFeatured = heroPool.slice(1, 7);

  const trendingSwimlane = useMemo(
    () => [...games].sort((a, b) => b.playCount - a.playCount).slice(0, 7),
    [games],
  );
  const gdSwimlane = useMemo(
    () => games.filter((g) => g.provider === 'gamedistribution').slice(0, 7),
    [games],
  );
  const originalsSwimlane = useMemo(
    () => games.filter((g) => g.provider === 'local' || g.sourceType === 'hosted').slice(0, 7),
    [games],
  );

  function resetFilters() {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedTag('');
    setInputMode('');
    applyFeedPreset('home');
    router.replace('/');
  }

  function jumpToFavorites() {
    setShelfTab(favorites.length > 0 ? 'favorites' : 'recent');
    const el = document.getElementById('player-shelf');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleToggleSidebar() {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);
  const headingTitle = activeCategoryObj
    ? localizeCategory(activeCategoryObj, locale).name
    : activeFeed === 'trending'
      ? isZh
        ? '热门飙升榜单'
        : 'Trending Games'
      : activeFeed === 'newest'
        ? isZh
          ? '新游入舱'
          : 'New Releases'
        : activeFeed === 'mobile'
          ? isZh
            ? '掌机触屏畅玩专区'
            : 'Touch Deck Games'
          : activeFeed === 'gamedist'
            ? isZh
              ? 'GameDistribution 全球正版库'
              : 'GameDistribution Catalog'
            : activeFeed === 'originals'
              ? isZh
                ? 'PlayDock 自研卡带精选'
                : 'PlayDock Originals'
              : !isPureHome
                ? dict.home.filteredResults(totalGames)
                : dict.home.allPlayableGames(totalGames);

  const savedTotal = hydrated ? favorites.length : 0;

  return (
    <div className="deck-grid-bg min-h-[100dvh] bg-background text-foreground">
      <PortalHeader
        searchQuery={searchQuery}
        sidebarCollapsed={sidebarCollapsed}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        onJumpFavorites={jumpToFavorites}
        onToggleSidebar={handleToggleSidebar}
      />

      <div className="flex w-full">
        <CrazySidebar
          categories={categories}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          activeFeed={activeFeed}
          activeCategory={selectedCategory}
          onSelectFeed={(mode) => applyFeedPreset(mode)}
          onSelectCategory={(slug) => {
            setSelectedCategory(slug);
            setActiveFeed('home');
            setProviderFilter('all');
            setPage(1);
          }}
        />

        {/* Full-bleed Widescreen Deck Canvas (aligned with Sidebar top baseline) */}
        <main
          ref={mainScopeRef}
          id="main-content"
          className="min-w-0 flex-1 px-3.5 pt-3 pb-24 sm:px-5 lg:pt-3 lg:pr-7 lg:pb-16 lg:pl-5 2xl:pr-9"
        >
          <div className="w-full">
            {/* Mobile & Tablet Horizontal Category Quick-Pills (< lg) */}
            <nav
              aria-label={isZh ? '快捷分类切换' : 'Quick category filters'}
              className="no-scrollbar -mx-3.5 mb-4 flex snap-x gap-2 overflow-x-auto px-3.5 pb-1 sm:-mx-5 sm:px-5 lg:hidden"
            >
              <button
                type="button"
                onClick={() => applyFeedPreset('home')}
                className={`inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors active:scale-95 ${
                  selectedCategory === 'all' && activeFeed === 'home'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground'
                }`}
              >
                <DockIcon name="dock-home" filled={selectedCategory === 'all' && activeFeed === 'home'} className="h-3.5 w-3.5" />
                <span>{isZh ? '精选舱' : 'All'}</span>
              </button>

              <button
                type="button"
                onClick={() => applyFeedPreset('mobile')}
                className={`inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors active:scale-95 ${
                  selectedCategory === 'all' && activeFeed === 'mobile'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground'
                }`}
              >
                <DockIcon name="mobile" className="h-3.5 w-3.5 text-signal" />
                <span>{isZh ? '触屏玩' : 'Touch'}</span>
              </button>

              <button
                type="button"
                onClick={() => applyFeedPreset('gamedist')}
                className={`inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors active:scale-95 ${
                  selectedCategory === 'all' && activeFeed === 'gamedist'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground'
                }`}
              >
                <DockIcon name="gd-globe" className="h-3.5 w-3.5 text-emerald-400" />
                <span>GD Hits</span>
              </button>

              {categories.map((cat) => {
                const iconName = pickCategoryDockIcon(cat.slug);
                const hwColor = pickCategoryHardwareColor(cat.slug);
                const loc = localizeCategory(cat, locale);
                const active = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setActiveFeed('home');
                      setProviderFilter('all');
                      setPage(1);
                    }}
                    className={`inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-foreground'
                    }`}
                  >
                    <DockIcon
                      name={iconName}
                      className="h-3.5 w-3.5"
                      style={{ color: active ? '#FFFFFF' : hwColor }}
                    />
                    <span>{loc.name}</span>
                  </button>
                );
              })}
            </nav>

            {/* 1. Widescreen Panoramic Bento Hero Showcase */}
            {isPureHome && primaryHero && primaryHeroLoc && (
              <section aria-label={dict.home.featuredBadge} className="mb-7 sm:mb-9">
                <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
                  {/* Left Panoramic Hero Cartridge Stage */}
                  <Link
                    ref={heroCardRef}
                    data-hero-main="true"
                    href={`/games/${primaryHero.slug}`}
                    className="group relative aspect-video overflow-hidden rounded-2xl bg-card ring-1 ring-border transition-[box-shadow] duration-200 hover:ring-2 hover:ring-primary active:scale-[0.99] lg:col-span-6 min-[1900px]:col-span-5"
                  >
                    <img
                      ref={heroImgRef}
                      src={primaryHero.coverUrl}
                      alt={primaryHeroLoc.title}
                      width={1280}
                      height={720}
                      fetchPriority="high"
                      decoding="async"
                      className="h-full w-full object-cover will-change-transform"
                    />
                    {/* Interactive GSAP cursor radial spotlight */}
                    <div
                      ref={heroGlowRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1/3 bg-[radial-gradient(circle_at_center,rgba(255,107,26,0.22),transparent_55%)] opacity-0"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E]/94 via-[#090B0E]/50 to-transparent sm:bg-gradient-to-r sm:from-[#090B0E]/92 sm:via-[#090B0E]/48 sm:to-transparent" />
                    <div
                      data-hero-copy="true"
                      className="absolute inset-0 flex flex-col justify-end p-4 sm:p-7"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="inline-flex items-center gap-1 rounded-sm bg-primary px-2.5 py-0.5 text-[11px] font-extrabold text-white sm:px-3 sm:py-1 sm:text-xs">
                          <DockIcon name="newest" filled className="h-3 w-3" />
                          <span>{dict.home.featuredBadge}</span>
                        </span>
                        {primaryHeroLoc.categoryName && (
                          <span className="rounded-sm bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur-xs sm:px-3 sm:py-1 sm:text-xs">
                            {primaryHeroLoc.categoryName}
                          </span>
                        )}
                        {primaryHero.mobileFriendly && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-[#0E1218]/75 px-2 py-0.5 text-[11px] font-semibold text-signal ring-1 ring-white/10 backdrop-blur-xs">
                            <DockIcon name="mobile" className="h-3 w-3" />
                            <span>{dict.home.mobileTag}</span>
                          </span>
                        )}
                      </div>

                      <h1 className="font-display mt-2 max-w-[20ch] text-xl font-extrabold tracking-tight text-white sm:mt-3 sm:text-3xl xl:text-4xl">
                        {primaryHeroLoc.title}
                      </h1>
                      <p className="mt-1.5 hidden max-w-[46ch] line-clamp-2 text-sm text-slate-200 sm:block">
                        {primaryHeroLoc.tagline}
                      </p>

                      <div className="mt-3 sm:mt-5">
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-5 text-xs font-extrabold text-white shadow-[0_4px_18px_rgba(255,107,26,0.4)] transition-transform duration-200 group-hover:scale-105 sm:h-11 sm:gap-2 sm:px-7 sm:text-sm">
                          <DockIcon name="play" filled className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span>{dict.home.playNow}</span>
                        </span>
                      </div>
                    </div>
                  </Link>

                  {/* Right Featured Bento Matrix (2x2 on standard desktop, 3x2 on >=1900px ultrawide) */}
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:col-span-6 min-[1900px]:col-span-7 min-[1900px]:grid-cols-3">
                    {bentoSideFeatured.map((item, idx) => (
                      <div
                        key={item.id}
                        data-hero-side-item="true"
                        className={idx >= 4 ? 'hidden min-[1900px]:block' : ''}
                      >
                        <GameCard
                          game={item}
                          favorited={hydrated && isFavorite(item.slug)}
                          onToggleFavorite={toggleFavorite}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* 2. Recently Played & Favorites Shelf */}
            {hydrated && (
              <RecentFavoritesShelf
                recent={recent}
                favorites={favorites}
                activeTab={shelfTab}
                onTabChange={setShelfTab}
                onClearRecent={clearRecent}
                onToggleFavorite={toggleFavorite}
              />
            )}

            {/* 3. Curated Widescreen Swimlanes */}
            {isPureHome && trendingSwimlane.length > 0 && (
              <SwimlaneSection
                title={isZh ? '火力飙升热榜' : 'Trending Now'}
                ariaLabel="Trending Now"
                icon={<DockIcon name="trending" filled className="h-5 w-5 text-primary" />}
                actionLabel={isZh ? '查看全榜' : 'View all'}
                onAction={() => applyFeedPreset('trending')}
                games={trendingSwimlane}
                ranked
                hydrated={hydrated}
                isFavorite={isFavorite}
                onToggleFavorite={toggleFavorite}
              />
            )}

            {isPureHome && gdSwimlane.length > 0 && (
              <SwimlaneSection
                title={isZh ? 'GameDistribution 全球精选' : 'GameDistribution Hits'}
                ariaLabel="GameDistribution Picks"
                icon={<DockIcon name="gd-globe" className="h-5 w-5 text-signal" />}
                actionLabel={isZh ? '浏览全部 GD 游戏' : 'Browse GD catalog'}
                onAction={() => applyFeedPreset('gamedist')}
                games={gdSwimlane}
                hydrated={hydrated}
                isFavorite={isFavorite}
                onToggleFavorite={toggleFavorite}
              />
            )}

            {isPureHome && originalsSwimlane.length > 0 && (
              <SwimlaneSection
                title={isZh ? 'PlayDock 原创街机卡带' : 'Arcade Originals'}
                ariaLabel="PlayDock Originals"
                icon={<DockIcon name="originals" className="h-5 w-5 text-amber" />}
                actionLabel={isZh ? '全部原创' : 'View originals'}
                onAction={() => applyFeedPreset('originals')}
                games={originalsSwimlane}
                hydrated={hydrated}
                isFavorite={isFavorite}
                onToggleFavorite={toggleFavorite}
              />
            )}

            <AdSlot
              enabled={siteSettings?.adsenseEnabled}
              clientId={siteSettings?.adsenseClientId}
              slot={siteSettings?.adsenseSlotHomeTop}
              format="horizontal"
            />

            {/* 4. Filter Bar & Full-Bleed Multi-Column Widescreen Game Wall */}
            <section aria-label={dict.home.footerHall}>
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display text-base font-extrabold text-foreground sm:text-xl">
                    {headingTitle}
                    <span className="ml-2 font-mono text-sm font-semibold tabular-nums text-muted-foreground">
                      [{totalGames}]
                    </span>
                  </h2>
                  {!isPureHome && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex h-8 items-center rounded-lg bg-secondary px-3 text-xs font-semibold text-foreground transition-colors hover:bg-primary hover:text-white active:scale-95"
                    >
                      {dict.home.resetFilters}
                    </button>
                  )}
                </div>

                <div className="no-scrollbar -mx-3.5 flex items-center gap-2 overflow-x-auto px-3.5 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  <div className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3">
                    <DockIcon name="mobile" className="h-3.5 w-3.5 text-signal" />
                    <span className="text-xs font-semibold text-foreground">
                      {dict.home.mobileOnly}
                    </span>
                    <AnimatedSwitch
                      size="sm"
                      checked={mobileOnly}
                      onCheckedChange={(checked) => {
                        setMobileOnly(checked);
                        setPage(1);
                      }}
                      label={dict.home.mobileOnly}
                    />
                  </div>

                  <select
                    aria-label={dict.home.allInputs}
                    value={inputMode}
                    onChange={(e) => {
                      setInputMode(e.target.value as '' | InputMode);
                      setPage(1);
                    }}
                    className="h-10 shrink-0 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground"
                  >
                    <option value="">{dict.home.allInputs}</option>
                    <option value="touch">{dict.home.inputTouch}</option>
                    <option value="keyboard">{dict.home.inputKeyboard}</option>
                    <option value="mouse">{dict.home.inputMouse}</option>
                    <option value="gamepad">{dict.home.inputGamepad}</option>
                  </select>

                  <div className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5">
                    <DockIcon name="sort" className="h-3.5 w-3.5 text-muted-foreground" />
                    <select
                      aria-label={isZh ? '排序方式' : 'Sort games'}
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value as SortOption);
                        setPage(1);
                      }}
                      className="bg-transparent text-xs font-semibold text-foreground focus:outline-none"
                    >
                      <option value="popular">{dict.home.sortPopular}</option>
                      <option value="newest">{dict.home.sortNewest}</option>
                      <option value="plays">{dict.home.sortPlays}</option>
                      <option value="rating">{dict.home.sortRating}</option>
                    </select>
                  </div>
                </div>
              </div>

              {selectedTag && (
                <div className="mb-4 flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">{dict.home.currentTag}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTag('');
                      setPage(1);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary/15 px-3 text-xs font-semibold text-primary hover:bg-primary/25"
                  >
                    <span>#{selectedTag}</span>
                    <DockIcon name="close" className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-card p-5 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 min-[1800px]:grid-cols-7 min-[2250px]:grid-cols-8">
                  {Array.from({ length: 14 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-video animate-pulse rounded-xl bg-card ring-1 ring-border"
                    />
                  ))}
                </div>
              ) : games.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center sm:py-16">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-primary">
                    <DockIcon name="originals" className="h-6 w-6" />
                  </span>
                  <h3 className="font-display mt-4 text-lg font-bold text-foreground">
                    {dict.home.emptyTitle}
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                    {dict.home.emptyDesc}
                  </p>
                  {!isPureHome && (
                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="h-11 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground hover:opacity-90"
                      >
                        {dict.home.viewAllGames}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div
                    ref={wallGridRef}
                    id="game-wall-grid"
                    className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 min-[1800px]:grid-cols-7 min-[2250px]:grid-cols-8"
                  >
                    {games.map((game) => (
                      <GameCard
                        key={game.id}
                        game={game}
                        favorited={hydrated && isFavorite(game.slug)}
                        onToggleFavorite={toggleFavorite}
                      />
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <nav
                      aria-label="Pagination"
                      className="mt-8 flex items-center justify-center gap-2"
                    >
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => handlePageChange(Math.max(1, page - 1))}
                        className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary active:scale-95 disabled:opacity-40"
                      >
                        <DockIcon name="chevron-left" className="h-4 w-4" />
                        <span>{dict.home.prevPage}</span>
                      </button>
                      <span className="px-2.5 font-mono text-xs font-semibold tabular-nums text-muted-foreground sm:text-sm">
                        {dict.home.pageInfo(page, totalPages)}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => handlePageChange(Math.min(totalPages, page + 1))}
                        className="inline-flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary active:scale-95 disabled:opacity-40"
                      >
                        <span>{dict.home.nextPage}</span>
                        <DockIcon name="chevron-right" className="h-4 w-4" />
                      </button>
                    </nav>
                  )}
                </>
              )}
            </section>

            {/* 5. Crawlable SEO/GEO Platform Overview & FAQ Section */}
            {isPureHome && (
              <section
                aria-label={isZh ? '平台说明与常见问题' : 'Platform Overview & FAQ'}
                className="mt-10 rounded-2xl border border-border/80 bg-card/70 p-5 sm:p-6"
              >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-5">
                    <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-1 font-mono text-[11px] font-bold text-primary">
                      <DockIcon name="originals" className="h-3.5 w-3.5" />
                      <span>{isZh ? '关于 PlayDock 游舱' : 'INSTANT BROWSER ARCADE'}</span>
                    </div>
                    <h2 className="font-display text-lg font-extrabold text-foreground sm:text-xl">
                      {isZh
                        ? '免下载、跨源沙箱隔离的 HTML5 & WebGL 游戏大厅'
                        : 'Play Free HTML5 & WebGL Browser Games With Zero Downloads'}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {isZh
                        ? '游舱 PlayDock 汇聚原创街机微游与 GameDistribution 正版授权作品。每款托管游戏均运行于独立跨源安全沙箱，桌面端支持键鼠/手柄微操，移动端提供触屏专属适配。'
                        : 'PlayDock brings together handcrafted arcade originals and licensed GameDistribution HTML5/WebGL hits in an isolated cross-origin sandbox. Jump straight into action, racing, shooting, and puzzle titles from desktop or mobile browsers.'}
                    </p>
                    {categories.filter((c) => c.publishedCount > 0).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {categories
                          .filter((c) => c.publishedCount > 0)
                          .map((cat) => {
                            const cLoc = localizeCategory(cat, locale);
                            return (
                              <Link
                                key={cat.id}
                                href={`/category/${encodeURIComponent(cat.slug)}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                              >
                                <span>{cLoc.name}</span>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  {cat.publishedCount}
                                </span>
                              </Link>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 lg:col-span-7">
                    <h3 className="font-display text-sm font-extrabold text-foreground">
                      {isZh ? '玩家常见问题 (FAQ)' : 'Frequently Asked Questions'}
                    </h3>
                    {[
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
                    ].map((item) => (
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
                </div>
              </section>
            )}

            <PortalFooter categories={categories} />
          </div>
        </main>
      </div>

      <MobileBottomNav
        activeFeed={activeFeed}
        activeCategory={selectedCategory}
        savedCount={savedTotal}
        onSelectFeed={(mode) => applyFeedPreset(mode)}
        onOpenCategories={() => setMobileSidebarOpen(true)}
        onJumpSaved={jumpToFavorites}
      />
    </div>
  );
}
