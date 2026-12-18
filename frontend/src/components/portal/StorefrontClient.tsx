'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { toast } from 'sonner';
import type { Category, Game, InputMode, SiteSettings } from '@/lib/types';
import { api } from '@/lib/api';
import { usePlayerStore } from '@/lib/player-store';
import { COLLECTIONS } from '@/lib/collections';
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
import { GameCard, INPUT_MODE_ICON } from '@/components/portal/GameCard';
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

interface StorefrontQueryParams {
  q: string;
  cat: string;
  tag: string;
  feed: QuickFeedMode;
}

/**
 * Isolated query watcher so `useSearchParams()` bails out only this empty `<Suspense>` boundary
 * while keeping the entire `StorefrontClient` HTML tree statically cached by Next.js ISR.
 */
function StorefrontQueryWatcher({
  onSync,
}: {
  onSync: (params: StorefrontQueryParams) => void;
}) {
  const searchParams = useSearchParams();
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;
  const initializedRef = useRef(false);

  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    const cat = searchParams.get('category') ?? 'all';
    const tag = searchParams.get('tag') ?? '';
    const feed = (searchParams.get('feed') as QuickFeedMode | null) ?? 'home';
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (q === '' && cat === 'all' && tag === '' && feed === 'home') {
        return;
      }
    }
    onSyncRef.current({ q, cat, tag, feed });
  }, [searchParams]);

  return null;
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
  const { locale, dict, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const { hydrated, recent, favorites, isFavorite, toggleFavorite, clearRecent } = usePlayerStore();

  const mainScopeRef = useRef<HTMLElement>(null);
  const heroStageRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroProgressRef = useRef<HTMLSpanElement>(null);
  const heroProgressTweenRef = useRef<gsap.core.Tween | null>(null);
  const heroBootedRef = useRef(false);
  const wallGridRef = useRef<HTMLDivElement>(null);

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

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

  const heroPool = useMemo(() => {
    const combined = [...featuredGames];
    for (const g of games) {
      if (!combined.some((x) => x.id === g.id)) combined.push(g);
      if (combined.length >= 6) break;
    }
    return combined.slice(0, 6);
  }, [featuredGames, games]);

  const safeHeroIndex = heroPool.length > 0 ? heroIndex % heroPool.length : 0;
  const primaryHero = heroPool[safeHeroIndex] ?? null;
  const primaryHeroLoc = primaryHero ? localizeGame(primaryHero, locale) : null;

  // GSAP 1: Console Boot Hero Choreography + Interactive Cursor Glare Parallax
  useGSAP(
    () => {
      if (!isPureHome) return;
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.fromTo(
          '[data-hero-main]',
          { opacity: 0, scale: 0.99, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.46, clearProps: 'transform' },
        )
          .fromTo(
            '[data-hero-copy] > *',
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.34, stagger: 0.05, clearProps: 'transform' },
            '-=0.28',
          )
          .fromTo(
            '[data-hero-cartridge]',
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.32, stagger: 0.04, clearProps: 'transform' },
            '-=0.28',
          );
      });
    },
    { scope: mainScopeRef, dependencies: [isPureHome] },
  );

  // GSAP 1B: Cinema Stage Switch Transition
  useEffect(() => {
    if (!isPureHome || !primaryHero) return;
    if (!heroBootedRef.current) {
      heroBootedRef.current = true;
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    if (heroImgRef.current) {
      gsap.fromTo(
        heroImgRef.current,
        { opacity: 0.42, scale: 1.03 },
        { opacity: 1, scale: 1, duration: 0.36, ease: 'power2.out' },
      );
    }
    const copyEl = heroStageRef.current?.querySelector('[data-hero-copy]');
    if (copyEl) {
      gsap.fromTo(
        copyEl,
        { opacity: 0.5, y: 6 },
        { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out', clearProps: 'transform' },
      );
    }
  }, [isPureHome, primaryHero?.id, primaryHero]);

  // GSAP 1C: Auto-Cycle Cartridge Progress Bar (pauses on hover/focus, disabled for reduced motion)
  useEffect(() => {
    heroProgressTweenRef.current?.kill();
    heroProgressTweenRef.current = null;

    if (!isPureHome || heroPool.length <= 1) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const bar = heroProgressRef.current;
    if (!bar) return;

    const tween = gsap.fromTo(
      bar,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: 6.5,
        ease: 'none',
        transformOrigin: 'left center',
        paused: heroPaused,
        onComplete: () => {
          setHeroIndex((prev) => (prev + 1) % heroPool.length);
        },
      },
    );
    heroProgressTweenRef.current = tween;

    return () => {
      tween.kill();
      heroProgressTweenRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPureHome, safeHeroIndex, heroPool.length]);

  useEffect(() => {
    const tween = heroProgressTweenRef.current;
    if (!tween) return;
    if (heroPaused) {
      tween.pause();
    } else {
      tween.play();
    }
  }, [heroPaused]);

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
    router.replace(localizePath('/'));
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
      <Suspense fallback={null}>
        <StorefrontQueryWatcher
          onSync={({ q, cat, tag, feed }) => {
            setSearchQuery(q);
            setSelectedCategory(cat);
            setSelectedTag(tag);
            applyFeedPreset(feed, false);
          }}
        />
      </Suspense>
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

            {/* 0. Portal SEO Masthead H1 + Quick Collection Hubs */}
            {isPureHome && (
              <header className="mb-3.5 flex flex-col gap-2 rounded-2xl border border-border/80 bg-card/75 px-4 py-2.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 items-center rounded-md bg-primary/15 px-2 font-mono text-[10px] font-extrabold tracking-wider text-primary uppercase">
                    {isZh
                      ? `${totalGames.toLocaleString('zh-CN')}+ 即点即玩`
                      : `${totalGames.toLocaleString('en-US')}+ Instant Play`}
                  </span>
                  <h1 className="font-display text-sm font-extrabold tracking-tight text-foreground sm:text-base lg:text-lg">
                    {isZh
                      ? '游舱 PlayDock — 免费在线即玩 HTML5 网页小游戏'
                      : 'PlayDock — Free Instant HTML5 & WebGL Browser Games'}
                  </h1>
                </div>
                <nav
                  aria-label={isZh ? '热门游戏专题直达' : 'Featured game collections'}
                  className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 text-[11px] font-semibold"
                >
                  <Link
                    href={localizePath('/christmas-games')}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-primary/35 bg-primary/10 px-2.5 text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    <span>{isZh ? '圣诞特辑' : 'Christmas Games'}</span>
                  </Link>
                  <Link
                    href={localizePath('/collections/free-browser-games')}
                    className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <span>{isZh ? '免下载精选' : 'Zero-Install'}</span>
                  </Link>
                  <Link
                    href={localizePath('/collections/io-games')}
                    className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <span>{isZh ? '.io 多人对战' : '.io Arena'}</span>
                  </Link>
                  <Link
                    href={localizePath('/collections/mobile-browser-games')}
                    className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <span>{isZh ? '手机触屏榜' : 'Mobile Touch'}</span>
                  </Link>
                </nav>
              </header>
            )}

            {/* 1. Cinema Deck Widescreen Banner + Embedded Floating Cartridge Dock */}
            {isPureHome && primaryHero && primaryHeroLoc && (
              <section
                aria-label={dict.home.featuredBadge}
                className="mb-7 sm:mb-9"
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                onFocusCapture={() => setHeroPaused(true)}
                onBlurCapture={() => setHeroPaused(false)}
                onKeyDown={(e) => {
                  if (heroPool.length <= 1) return;
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    setHeroIndex((prev) => (prev - 1 + heroPool.length) % heroPool.length);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    setHeroIndex((prev) => (prev + 1) % heroPool.length);
                  }
                }}
              >
                <div
                  ref={heroStageRef}
                  data-hero-main="true"
                  className="relative flex min-h-[400px] flex-col justify-between overflow-hidden rounded-2xl bg-[#0B0E13] shadow-[0_14px_36px_rgba(0,0,0,0.16)] ring-1 ring-border sm:min-h-[450px] md:min-h-[480px] lg:min-h-[510px] xl:min-h-[548px] dark:shadow-[0_18px_44px_rgba(0,0,0,0.48)]"
                >
                  {/* Top machined hardware accent hairline */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-primary via-[#FFB020]/75 to-signal/75 opacity-90"
                  />

                  {/* Full-bleed Cinema Artwork + Stretched Background Link */}
                  <img
                    ref={heroImgRef}
                    src={primaryHero.coverUrl}
                    alt={primaryHeroLoc.title}
                    width={1280}
                    height={720}
                    fetchPriority="high"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center will-change-transform"
                  />

                  {/* Multi-stop cinema editorial & dock scrims (crisp contrast in both Light & Dark themes) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(9,11,14,0.95)_0%,rgba(9,11,14,0.82)_40%,rgba(9,11,14,0.32)_74%,rgba(9,11,14,0.14)_100%)]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(9,11,14,0.96)_0%,rgba(9,11,14,0.58)_34%,transparent_68%)]"
                  />

                  <Link
                    href={localizePath(`/games/${primaryHero.slug}`)}
                    tabIndex={-1}
                    aria-label={primaryHeroLoc.title}
                    className="absolute inset-0 z-[1]"
                  />

                  {/* Upper Cinema Copy & Controls */}
                  <div className="pointer-events-none relative z-10 flex flex-1 flex-col justify-between px-4 pt-4 pb-2 sm:px-7 sm:pt-6 lg:px-8 lg:pt-7">
                    {/* Top Telemetry & Slide Stepper Bar */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs sm:px-3 sm:py-1 sm:text-xs">
                          <DockIcon name="newest" filled className="h-3 w-3" />
                          <span>{dict.home.featuredBadge}</span>
                          <span className="font-mono text-[10px] opacity-85">
                            {String(safeHeroIndex + 1).padStart(2, '0')}/{String(heroPool.length).padStart(2, '0')}
                          </span>
                        </span>

                        {primaryHeroLoc.categoryName && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur-md sm:px-3 sm:py-1 sm:text-xs">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: pickCategoryHardwareColor(
                                  primaryHero.categorySlug || '',
                                ),
                              }}
                              aria-hidden="true"
                            />
                            <span>{primaryHeroLoc.categoryName}</span>
                          </span>
                        )}

                        {primaryHero.mobileFriendly && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#0E1218]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#14C8B0] ring-1 ring-[#14C8B0]/30 backdrop-blur-md sm:py-1 sm:text-xs">
                            <DockIcon name="mobile" className="h-3 w-3" />
                            <span>{dict.home.mobileTag}</span>
                          </span>
                        )}

                        {primaryHero.trendReason && (
                          <span
                            title={primaryHero.trendReason}
                            className="hidden items-center gap-1 rounded-md bg-amber/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber ring-1 ring-amber/35 backdrop-blur-md sm:inline-flex sm:py-1 sm:text-xs"
                          >
                            <DockIcon name="trending" className="h-3 w-3" />
                            <span>{isZh ? 'Google 热度推荐' : 'Google Trend'}</span>
                          </span>
                        )}

                        {primaryHero.inputModes?.length > 0 && (
                          <span className="hidden items-center gap-1.5 rounded-md bg-black/45 px-2.5 py-1 text-white/75 ring-1 ring-white/10 backdrop-blur-md md:inline-flex">
                            {primaryHero.inputModes.slice(0, 3).map((m) => {
                              const ic = INPUT_MODE_ICON[m];
                              return ic ? (
                                <DockIcon key={m} name={ic} className="h-3 w-3" />
                              ) : null;
                            })}
                          </span>
                        )}
                      </div>

                      {heroPool.length > 1 && (
                        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setHeroIndex((prev) => (prev - 1 + heroPool.length) % heroPool.length)
                            }
                            aria-label={isZh ? '上一款推荐游戏' : 'Previous featured game'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/85 ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white active:scale-95"
                          >
                            <DockIcon name="chevron-left" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setHeroIndex((prev) => (prev + 1) % heroPool.length)}
                            aria-label={isZh ? '下一款推荐游戏' : 'Next featured game'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/85 ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white active:scale-95"
                          >
                            <DockIcon name="chevron-right" className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Main Spotlight Title, Description & Actions */}
                    <div data-hero-copy="true" className="my-auto max-w-[42rem] py-3 sm:py-4 lg:py-5">
                      <h2 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-tight text-white drop-shadow-xs sm:text-4xl lg:text-5xl xl:text-[3.35rem]">
                        {primaryHeroLoc.title}
                      </h2>
                      <p className="mt-2 max-w-[52ch] line-clamp-2 text-xs leading-relaxed text-slate-200/90 sm:mt-2.5 sm:text-sm lg:text-[15px]">
                        {primaryHeroLoc.tagline || primaryHeroLoc.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-300 sm:mt-3.5 sm:text-xs lg:text-[13px]">
                        {primaryHero.ratingCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-bold text-[#FFB020] tabular-nums">
                            <DockIcon name="star" filled className="h-3 w-3" />
                            {primaryHero.ratingAvg.toFixed(1)}
                          </span>
                        )}
                        <span className="tabular-nums">
                          {primaryHero.playCount.toLocaleString(isZh ? 'zh-CN' : 'en-US')}{' '}
                          {dict.home.playsSuffix}
                        </span>
                        <span className="hidden items-center gap-1.5 text-slate-300/90 sm:inline-flex">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#14C8B0] shadow-[0_0_6px_#14C8B0]" />
                          <span>{isZh ? '免下载 · 沙箱即点即玩' : 'Zero-Install · Sandboxed'}</span>
                        </span>
                      </div>

                      <div className="pointer-events-auto mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5">
                        <Link
                          href={localizePath(`/games/${primaryHero.slug}`)}
                          className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#FF8A47]/60 border-b-2 border-b-[#B83E00] bg-primary px-5 text-[13px] font-extrabold text-white shadow-[0_6px_22px_rgba(255,107,26,0.42)] transition-all hover:scale-[1.02] hover:brightness-105 active:scale-[0.99] sm:h-12 sm:px-7 sm:text-sm"
                        >
                          <DockIcon name="play" filled className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span>{dict.home.playNow}</span>
                        </Link>

                        {hydrated && (
                          <button
                            type="button"
                            onClick={() => {
                              const added = toggleFavorite(primaryHero.slug);
                              toast.success(
                                added
                                  ? dict.shelf.favoriteAdded(primaryHeroLoc.title)
                                  : dict.shelf.favoriteRemoved(primaryHeroLoc.title),
                              );
                            }}
                            aria-pressed={isFavorite(primaryHero.slug)}
                            className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold backdrop-blur-md transition-colors active:scale-95 sm:h-11 sm:px-4 sm:text-sm ${
                              isFavorite(primaryHero.slug)
                                ? 'bg-primary/25 text-white ring-1 ring-primary'
                                : 'bg-white/10 text-white/90 ring-1 ring-white/20 hover:bg-white/18'
                            }`}
                          >
                            <DockIcon
                              name="saved"
                              filled={isFavorite(primaryHero.slug)}
                              className={`h-3.5 w-3.5 ${
                                isFavorite(primaryHero.slug) ? 'text-primary' : 'text-white'
                              }`}
                            />
                            <span>
                              {isFavorite(primaryHero.slug)
                                ? dict.detail.favorited
                                : dict.detail.favorite}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Embedded Floating Cartridge Dock */}
                  {heroPool.length > 1 && (
                    <div
                      role="tablist"
                      aria-label={isZh ? '精选游戏卡带切换坞' : 'Featured games cartridge dock'}
                      className="no-scrollbar relative z-10 mr-auto mb-4 ml-4 flex w-fit max-w-[calc(100%-2rem)] snap-x snap-mandatory items-stretch gap-1 overflow-x-auto rounded-xl bg-[#070A0E]/80 p-1.5 ring-1 ring-white/12 backdrop-blur-md sm:mb-5 sm:ml-7 sm:gap-2 sm:p-2 lg:mb-6 lg:ml-8"
                    >
                      {heroPool.map((item, idx) => {
                        const itemLoc = localizeGame(item, locale);
                        const isActive = idx === safeHeroIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="tab"
                            data-hero-cartridge="true"
                            aria-selected={isActive}
                            aria-label={itemLoc.title}
                            onClick={() => {
                              if (isActive) {
                                router.push(localizePath(`/games/${item.slug}`));
                              } else {
                                setHeroIndex(idx);
                              }
                            }}
                            className={`group/cart relative h-[44px] shrink-0 snap-start overflow-hidden rounded-lg text-left transition-[box-shadow,ring-color] duration-200 sm:h-[48px] ${
                              isActive
                                ? 'w-[140px] ring-2 ring-primary shadow-[0_8px_20px_rgba(0,0,0,0.55)] sm:w-[172px] lg:w-[188px]'
                                : 'w-[86px] ring-1 ring-white/15 hover:ring-white/35 sm:w-[96px] lg:w-[104px]'
                            }`}
                          >
                            <img
                              src={item.coverUrl}
                              alt=""
                              width={320}
                              height={180}
                              loading="lazy"
                              decoding="async"
                              className={`h-full w-full object-cover transition-opacity duration-200 ${
                                isActive ? 'scale-105 opacity-95' : 'opacity-55'
                              }`}
                            />
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-[#090B0E]/92 via-[#090B0E]/38 to-transparent"
                            />

                            {/* Top-left slot number & active play prism */}
                            <span className="absolute inset-x-1.5 top-1.5 flex items-center justify-between">
                              <span
                                className={`rounded px-1 py-0.5 font-mono text-[9px] font-extrabold tabular-nums ${
                                  isActive
                                    ? 'bg-primary text-white'
                                    : 'bg-black/60 text-white/75 ring-1 ring-white/10'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {isActive && (
                                <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-black/65 text-primary ring-1 ring-primary/40">
                                  <DockIcon name="play" filled className="ml-0.5 h-2.5 w-2.5" />
                                </span>
                              )}
                            </span>

                            {/* Bottom title — always visible */}
                            <span
                              className="absolute inset-x-2 bottom-1.5 truncate font-display text-[11px] font-bold text-white drop-shadow-xs sm:text-[11.5px]"
                            >
                              {itemLoc.title}
                            </span>

                            {/* Active Auto-Cycle Progress Bar */}
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15"
                              >
                                <span
                                  ref={heroProgressRef}
                                  className="block h-full w-full origin-left scale-x-0 bg-primary"
                                />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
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
                  {isPureHome ? (
                    <h2 className="font-display text-base font-extrabold text-foreground sm:text-xl">
                      {headingTitle}
                      <span className="ml-2 font-mono text-sm font-semibold tabular-nums text-muted-foreground">
                        [{totalGames}]
                      </span>
                    </h2>
                  ) : (
                    <h1 className="font-display text-base font-extrabold text-foreground sm:text-xl">
                      {headingTitle}
                      <span className="ml-2 font-mono text-sm font-semibold tabular-nums text-muted-foreground">
                        [{totalGames}]
                      </span>
                    </h1>
                  )}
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
                                href={localizePath(`/category/${encodeURIComponent(cat.slug)}`)}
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
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {COLLECTIONS.map((col) => {
                        const colHref =
                          col.slug === 'christmas-games'
                            ? '/christmas-games'
                            : `/collections/${encodeURIComponent(col.slug)}`;
                        const label = isZh ? col.h1Zh : col.h1En;
                        return (
                          <Link
                            key={col.slug}
                            href={localizePath(colHref)}
                            className="inline-flex items-center rounded-lg border border-border/80 bg-secondary/50 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                          >
                            {label}
                          </Link>
                        );
                      })}
                    </div>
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
