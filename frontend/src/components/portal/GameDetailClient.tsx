'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { toast } from 'sonner';
import type { Category, Game, SiteSettings } from '@/lib/types';
import { api } from '@/lib/api';
import { usePlayerStore } from '@/lib/player-store';
import { sessionSeconds, trackEvent } from '@/lib/analytics';
import { isAutomatedBotClient } from '@/lib/public-routes';
import { formatPlayCountLocalized, localizeGame } from '@/lib/i18n/config';
import { buildGameTips } from '@/lib/game-tips';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon, pickCategoryHardwareColor } from '@/components/icons/PlayDockIcons';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CrazySidebar } from '@/components/portal/CrazySidebar';
import { MobileBottomNav } from '@/components/portal/MobileBottomNav';
import { GameCard, INPUT_MODE_ICON } from '@/components/portal/GameCard';
import { ReportGameDialog } from '@/components/portal/ReportGameDialog';
import { PortalFooter } from '@/components/portal/PortalFooter';
import { AdSlot } from '@/components/monetization/AdSlot';

gsap.registerPlugin(useGSAP);

export interface GameFaqItem {
  q: string;
  a: string;
}

interface GameDetailClientProps {
  slug: string;
  initialGame: Game | null;
  initialRelated: Game[];
  siteSettings?: SiteSettings;
  faqs?: GameFaqItem[];
}

export function GameDetailClient({
  slug,
  initialGame,
  initialRelated,
  siteSettings,
  faqs = [],
}: GameDetailClientProps) {
  const router = useRouter();
  const scopeRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ratingGroupRef = useRef<HTMLDivElement>(null);

  const { locale, dict, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const { hydrated, favorites, isFavorite, toggleFavorite, recordRecentPlay } = usePlayerStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const [game, setGame] = useState<Game | null>(initialGame);
  const [related, setRelated] = useState<Game[]>(initialRelated);
  const [moreGames, setMoreGames] = useState<Game[]>(initialRelated);
  const [loading, setLoading] = useState(!initialGame);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [stageLaunched, setStageLaunched] = useState(true);
  const [immersiveFullscreen, setImmersiveFullscreen] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);

  const [hoverRating, setHoverRating] = useState(0);
  const [userRating, setUserRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);

  // Play-session telemetry: stamped when the stage first launches, closed on the
  // way out so GA4 can report real engagement time instead of bounce noise.
  const sessionRef = useRef<{ slug: string; startedAt: number } | null>(null);
  const sessionClosedRef = useRef<string | null>(null);

  const closeSession = useCallback(() => {
    const active = sessionRef.current;
    if (!active || sessionClosedRef.current === active.slug) return;
    const seconds = sessionSeconds(active.startedAt);
    if (!seconds) return;
    sessionClosedRef.current = active.slug;
    trackEvent('game_session_end', {
      game_slug: active.slug,
      engagement_seconds: seconds,
    });
  }, []);

  // fire game_start once the stage actually shows a playable frame
  useEffect(() => {
    if (!game || !stageLaunched) return;
    if (sessionRef.current?.slug === game.slug) return;
    closeSession();
    sessionRef.current = { slug: game.slug, startedAt: Date.now() };
    trackEvent('game_start', {
      game_slug: game.slug,
      game_title: game.titleEn || game.title,
      category: game.categorySlug || '',
      provider: game.provider || '',
      source_type: game.sourceType || '',
    });
  }, [game, stageLaunched, closeSession]);

  // close the session on unload so average engagement time is measurable
  useEffect(() => {
    window.addEventListener('pagehide', closeSession);
    return () => {
      window.removeEventListener('pagehide', closeSession);
      closeSession();
    };
  }, [closeSession]);

  useEffect(() => {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    setStageLaunched(!isCoarse);
    setImmersiveFullscreen(false);
  }, [slug]);

  useEffect(() => {
    const onFsChange = () => {
      setNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!immersiveFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImmersiveFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [immersiveFullscreen]);

  // GSAP Theater Stage Boot Reveal
  useGSAP(
    () => {
      if (loading || !game) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '[data-theater-block]',
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.38,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      });
    },
    { scope: scopeRef, dependencies: [slug, loading] },
  );

  useEffect(() => {
    api
      .getCategories()
      .then((res) => setCategories(res.items))
      .catch(() => {});
    api
      .listPublicGames({ sort: 'popular', page: 1, pageSize: 16 })
      .then((res) => {
        setMoreGames(res.items.filter((g) => g.slug !== slug).slice(0, 12));
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    let active = true;
    if (initialGame) {
      setGame(initialGame);
      setRelated(initialRelated);
      setLoading(false);
      if (initialGame.status === 'published' && !isAutomatedBotClient()) {
        recordRecentPlay(initialGame.slug);
        api
          .recordPlay(initialGame.slug)
          .then(({ playCount }) => {
            if (active) setGame((prev) => (prev ? { ...prev, playCount } : prev));
          })
          .catch(() => {});
      }
      return () => {
        active = false;
      };
    }

    setLoading(true);
    api
      .getGameDetail(slug)
      .then((res) => {
        if (!active) return;
        setGame(res.game);
        setRelated(res.related);
        if (res.game.status === 'published' && !isAutomatedBotClient()) {
          recordRecentPlay(res.game.slug);
          api.recordPlay(res.game.slug).catch(() => {});
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : dict.detail.notFoundTitle);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, initialGame, initialRelated, recordRecentPlay, dict.detail.notFoundTitle]);

  const loc = game ? localizeGame(game, locale) : null;
  const gameTips = game ? buildGameTips(game, locale === 'zh') : [];
  const [iframeSrc, setIframeSrc] = useState(
    game ? (game.sourceType === 'hosted' ? game.playUrl : game.sandboxUrl || game.playUrl) : '',
  );

  useEffect(() => {
    if (!game) {
      setIframeSrc('');
      return;
    }
    if (game.sourceType !== 'hosted') {
      if (game.playUrl.includes('gamedistribution.com') && typeof window !== 'undefined') {
        try {
          const gdUrl = new URL(game.playUrl);
          if (!gdUrl.searchParams.has('gd_sdk_referrer_url')) {
            gdUrl.searchParams.set('gd_sdk_referrer_url', window.location.href);
          }
          setIframeSrc(gdUrl.toString());
          return;
        } catch {
          setIframeSrc(game.playUrl);
          return;
        }
      }
      setIframeSrc(game.playUrl);
      return;
    }

    const candidate = game.sandboxUrl || game.playUrl;
    try {
      const parsed = new URL(candidate, window.location.origin);
      const isSandboxLocal =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      const isBrowserLocal =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isSandboxLocal && !isBrowserLocal) {
        setIframeSrc(game.playUrl);
      } else {
        setIframeSrc(candidate);
      }
    } catch {
      setIframeSrc(game.playUrl);
    }
  }, [game]);

  function exitAllFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setImmersiveFullscreen(false);
  }

  function enterFullscreen(launchIfNeeded = true) {
    if (launchIfNeeded) setStageLaunched(true);

    if (immersiveFullscreen || document.fullscreenElement) {
      exitAllFullscreen();
      return;
    }

    const el = stageRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;

    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

    if (isMobileViewport) {
      setImmersiveFullscreen(true);
      return;
    }

    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        setImmersiveFullscreen(true);
      });
    } else if (el?.webkitRequestFullscreen) {
      try {
        el.webkitRequestFullscreen();
      } catch {
        setImmersiveFullscreen(true);
      }
    } else {
      setImmersiveFullscreen(true);
    }
  }

  async function handleRate(score: number) {
    if (!game || submittingRating || game.status !== 'published') return;
    setSubmittingRating(true);
    try {
      const updated = await api.rateGame(game.slug, score);
      setUserRating(score);
      setGame((prev) =>
        prev
          ? { ...prev, ratingAvg: updated.ratingAvg, ratingCount: updated.ratingCount }
          : prev,
      );

      if (ratingGroupRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const stars = ratingGroupRef.current.querySelectorAll('[data-rate-star]');
        gsap.fromTo(
          Array.from(stars).slice(0, score),
          { scale: 0.6 },
          { scale: 1, duration: 0.35, stagger: 0.04, ease: 'back.out(2.5)' },
        );
      }

      toast.success(dict.detail.ratedToast(score));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : dict.detail.rateFailed);
    } finally {
      setSubmittingRating(false);
    }
  }

  function handleToggleSidebar() {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  }

  const favActive = game && hydrated ? isFavorite(game.slug) : false;
  const sidebarRailGames = moreGames.length > 0 ? moreGames : related;
  const isAnyFullscreen = immersiveFullscreen || nativeFullscreen;
  const isPortraitGame = game?.orientation === 'portrait';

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
          activeCategory={game?.categorySlug ?? 'all'}
        />

        {/* Full-bleed Widescreen Theater Canvas */}
        <main
          ref={scopeRef}
          id="main-content"
          className="min-w-0 flex-1 px-3.5 pt-3 pb-24 sm:px-5 lg:pt-3 lg:pr-7 lg:pb-16 lg:pl-5 2xl:pr-9"
        >
          <div className="w-full">
            {/* Breadcrumb + Draft Preview Status (No Admin Link!) */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Link
                  href={localizePath('/')}
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg bg-card px-2.5 font-semibold text-foreground ring-1 ring-border hover:text-primary sm:bg-transparent sm:px-0 sm:ring-0"
                >
                  <DockIcon name="chevron-left" className="h-3.5 w-3.5 sm:hidden" />
                  <span>{dict.nav.home}</span>
                </Link>
                {game && loc?.categoryName && game.categorySlug && (
                  <>
                    <DockIcon name="chevron-right" className="h-3 w-3 opacity-60" />
                    <Link
                      href={localizePath(`/category/${encodeURIComponent(game.categorySlug)}`)}
                      className="shrink-0 font-semibold hover:text-primary"
                    >
                      {loc.categoryName}
                    </Link>
                  </>
                )}
                {loc && (
                  <>
                    <DockIcon name="chevron-right" className="hidden h-3 w-3 opacity-60 sm:inline" />
                    <span className="hidden truncate font-semibold text-foreground sm:inline">
                      {loc.title}
                    </span>
                  </>
                )}
              </nav>

              {game && game.status !== 'published' && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-amber/40 bg-amber/15 px-3 py-1 text-xs font-semibold text-amber">
                  <DockIcon name="report" className="h-3.5 w-3.5" />
                  <span>
                    {dict.detail.previewBanner(
                      game.status === 'draft' ? dict.admin.statusDraft : dict.admin.statusArchived,
                    )}
                  </span>
                </div>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="h-[340px] animate-pulse rounded-2xl bg-card sm:h-[580px] xl:col-span-9" />
                <div className="h-[320px] animate-pulse rounded-2xl bg-card sm:h-[580px] xl:col-span-3" />
              </div>
            ) : error || !game || !loc ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-12">
                <h1 className="font-display text-xl font-bold sm:text-2xl">
                  {error || dict.detail.notFoundTitle}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">{dict.detail.notFoundDesc}</p>
                <Link
                  href={localizePath('/')}
                  className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-bold text-white"
                >
                  {dict.detail.backHome}
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Left Panoramic Game Stage + Tactical Control Deck + Info */}
                <div className="space-y-4 sm:space-y-5 xl:col-span-9">
                  <section
                    ref={stageRef}
                    data-theater-block="true"
                    aria-label={loc.title}
                    className={
                      immersiveFullscreen
                        ? 'fixed inset-0 z-[70] flex h-[100dvh] w-[100vw] flex-col bg-stage'
                        : 'overflow-hidden rounded-2xl border border-border bg-stage shadow-2xl'
                    }
                  >
                    {/* Floating Controls in Immersive Viewport Fullscreen */}
                    {immersiveFullscreen && (
                      <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] left-[max(0.75rem,env(safe-area-inset-left))] z-20 flex items-center justify-between">
                        <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-[#101317]/80 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/15 backdrop-blur-md">
                          <DockIcon name="originals" className="h-3.5 w-3.5 text-primary" />
                          <span className="max-w-[36vw] truncate">{loc.title}</span>
                        </span>
                        <div className="pointer-events-auto flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReloadKey((k) => k + 1)}
                            aria-label={dict.detail.reload}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#101317]/80 text-white ring-1 ring-white/15 backdrop-blur-md active:scale-95"
                          >
                            <DockIcon name="reload" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={exitAllFullscreen}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-white shadow-lg active:scale-95"
                          >
                            <DockIcon name="exit-fullscreen" className="h-3.5 w-3.5" />
                            <span>{isZh ? '退出全屏' : 'Exit'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Game Canvas or Mobile Launch Splash */}
                    <div
                      className={
                        immersiveFullscreen
                          ? 'relative min-h-0 flex-1 w-full bg-stage pb-[env(safe-area-inset-bottom)]'
                          : isPortraitGame
                            ? 'relative h-[70dvh] min-h-[420px] max-h-[800px] w-full bg-stage'
                            : 'relative aspect-video min-h-[240px] w-full bg-stage sm:aspect-auto sm:h-[68vh] sm:min-h-[480px] sm:max-h-[860px] 2xl:h-[74vh]'
                      }
                    >
                      {stageLaunched ? (
                        <iframe
                          key={`${iframeSrc}-${reloadKey}`}
                          src={iframeSrc}
                          title={loc.title}
                          scrolling="no"
                          className="h-full w-full border-0"
                          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-modals"
                          allow="fullscreen; autoplay; gamepad; clipboard-write; encrypted-media"
                          allowFullScreen
                        />
                      ) : (
                        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-5 text-center text-white">
                          <img
                            src={game.coverUrl}
                            alt=""
                            width={640}
                            height={360}
                            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-stage via-stage/75 to-stage/55" />

                          <div className="relative z-10 flex flex-col items-center">
                            <img
                              src={game.coverUrl}
                              alt={loc.title}
                              width={192}
                              height={108}
                              className="h-20 w-36 rounded-xl object-cover shadow-2xl ring-2 ring-white/20 sm:h-24 sm:w-44"
                            />
                            <p className="font-display mt-3 text-base font-extrabold text-white sm:text-lg">
                              {loc.title}
                            </p>
                            <p className="mt-1 text-xs text-slate-300">
                              {game.mobileFriendly
                                ? isZh
                                  ? '已适配触屏操控 · 推荐全屏畅玩'
                                  : 'Touch ready · Best in fullscreen'
                                : isZh
                                  ? '推荐横屏或连接键鼠体验'
                                  : 'Desktop / keyboard recommended'}
                            </p>

                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => enterFullscreen(true)}
                                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-extrabold text-white shadow-lg transition-transform active:scale-95"
                              >
                                <DockIcon name="play" filled className="h-4 w-4" />
                                <span>{isZh ? '全屏开始游戏' : 'Play Fullscreen'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setStageLaunched(true)}
                                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold text-white backdrop-blur-xs active:scale-95"
                              >
                                <span>{isZh ? '窗口内试玩' : 'Play Inline'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Portrait Phone Landscape Recommendation Strip */}
                    {!immersiveFullscreen && stageLaunched && game.orientation === 'landscape' && (
                      <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#12161D] px-3.5 py-2 text-xs text-slate-300 sm:hidden">
                        <span className="inline-flex items-center gap-1.5">
                          <DockIcon name="mobile" className="h-3.5 w-3.5 rotate-90 text-signal" />
                          <span>
                            {isZh ? '横屏或开启全屏视野更佳' : 'Rotate phone or go fullscreen'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => enterFullscreen(true)}
                          className="font-bold text-primary"
                        >
                          {dict.detail.fullscreen}
                        </button>
                      </div>
                    )}

                    {/* Tactical Bottom Control Bar */}
                    {!immersiveFullscreen && (
                      <div className="flex flex-col gap-3 border-t border-white/10 bg-[#151A22] px-3.5 py-3 text-white sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={game.coverUrl}
                            alt={loc.title}
                            width={56}
                            height={40}
                            className="h-10 w-14 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h1 className="font-display truncate text-base font-extrabold sm:text-lg">
                                {loc.title}
                              </h1>
                              {game.provider === 'gamedistribution' ? (
                                <span className="hidden items-center gap-1 rounded-sm bg-signal/15 px-2 py-0.5 text-[10px] font-bold text-signal md:inline-flex">
                                  <DockIcon name="gd-globe" className="h-3 w-3" />
                                  <span>GD Official</span>
                                </span>
                              ) : game.sourceType === 'hosted' ? (
                                <span
                                  title={dict.detail.sandboxTooltip(game.sandboxUrl)}
                                  className="hidden items-center gap-1 rounded-sm bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary md:inline-flex"
                                >
                                  <DockIcon name="originals" className="h-3 w-3" />
                                  <span>{dict.detail.sandboxBadge}</span>
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                              <span className="truncate">{game.developer}</span>
                              <span className="inline-flex items-center gap-1 text-slate-200 tabular-nums">
                                <DockIcon name="trending" filled className="h-3 w-3 text-primary" />
                                {formatPlayCountLocalized(game.playCount, locale)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Interactive Star Rating + Tactical Action Buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                          {game.status === 'published' && (
                            <div
                              ref={ratingGroupRef}
                              className="inline-flex h-10 items-center gap-0.5 rounded-xl bg-white/5 px-2.5 ring-1 ring-white/10"
                              title={dict.detail.ratePrompt}
                              role="group"
                              aria-label={dict.detail.playerRating}
                            >
                              {[1, 2, 3, 4, 5].map((star) => {
                                const lit =
                                  star <= (hoverRating || userRating || Math.round(game.ratingAvg));
                                return (
                                  <button
                                    key={star}
                                    type="button"
                                    data-rate-star="true"
                                    disabled={submittingRating}
                                    onMouseEnter={() => setHoverRating(star)}
                                    onMouseLeave={() => setHoverRating(0)}
                                    onClick={() => handleRate(star)}
                                    aria-label={
                                      isZh ? `评分 ${star} 星` : `Rate ${star} out of 5 stars`
                                    }
                                    className="inline-flex h-8 w-7 items-center justify-center transition-transform hover:scale-110 active:scale-95"
                                  >
                                    <DockIcon
                                      name="star"
                                      filled={lit}
                                      className={`h-4 w-4 ${
                                        lit ? 'text-amber' : 'text-slate-600'
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                              {game.ratingCount > 0 && (
                                <span className="ml-1 font-mono text-xs font-bold text-amber tabular-nums">
                                  {game.ratingAvg.toFixed(1)}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              aria-pressed={favActive}
                              onClick={() => {
                                const added = toggleFavorite(game.slug);
                                toast.success(
                                  added
                                    ? dict.shelf.favoriteAdded(loc.title)
                                    : dict.shelf.favoriteRemoved(loc.title),
                                );
                              }}
                              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors active:scale-95 sm:px-3.5 ${
                                favActive
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-white/15 bg-white/5 text-slate-100 hover:bg-white/15'
                              }`}
                            >
                              <DockIcon name="saved" filled={favActive} className="h-4 w-4" />
                              <span className="hidden min-[420px]:inline">
                                {favActive ? dict.detail.favorited : dict.detail.favorite}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                const shareUrl =
                                  typeof window !== 'undefined'
                                    ? window.location.href
                                    : '';
                                trackEvent('share_click', {
                                  game_slug: game.slug,
                                  method:
                                    typeof navigator !== 'undefined' &&
                                    typeof navigator.share === 'function'
                                      ? 'native'
                                      : 'clipboard',
                                });
                                try {
                                  if (
                                    typeof navigator !== 'undefined' &&
                                    typeof navigator.share === 'function'
                                  ) {
                                    await navigator.share({
                                      title: loc.title,
                                      url: shareUrl,
                                    });
                                  } else if (shareUrl) {
                                    await navigator.clipboard.writeText(shareUrl);
                                    toast.success(isZh ? '链接已复制' : 'Link copied');
                                  }
                                } catch {
                                  // user dismissed the native share sheet
                                }
                              }}
                              aria-label={isZh ? '分享这款游戏' : 'Share this game'}
                              title={isZh ? '分享这款游戏' : 'Share this game'}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-100 transition-colors hover:bg-white/15 active:scale-95"
                            >
                              <DockIcon name="share" className="h-4 w-4" />
                            </button>

                            <ReportGameDialog slug={game.slug} title={loc.title} />

                            <button
                              type="button"
                              onClick={() => {
                                setStageLaunched(true);
                                setReloadKey((k) => k + 1);
                              }}
                              aria-label={dict.detail.reload}
                              title={dict.detail.reload}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-100 transition-colors hover:bg-white/15 active:scale-95"
                            >
                              <DockIcon name="reload" className="h-4 w-4" />
                            </button>

                            <a
                              href={iframeSrc}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={dict.detail.openNewTab}
                              title={dict.detail.openNewTab}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-100 transition-colors hover:bg-white/15 active:scale-95"
                            >
                              <DockIcon name="external" className="h-4 w-4" />
                            </a>

                            <button
                              type="button"
                              onClick={() => enterFullscreen(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-[#FF7D33] active:scale-95 sm:px-4"
                            >
                              <DockIcon
                                name={isAnyFullscreen ? 'exit-fullscreen' : 'fullscreen'}
                                className="h-3.5 w-3.5"
                              />
                              <span>{dict.detail.fullscreen}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Game Description, Controls & Tags Card */}
                  <article
                    data-theater-block="true"
                    className="rounded-2xl border border-border bg-card p-4 sm:p-6"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {loc.categoryName && game.categorySlug && (
                        <Link
                          href={localizePath(`/category/${encodeURIComponent(game.categorySlug)}`)}
                          className="inline-flex min-h-8 items-center rounded-lg px-3 py-1 text-xs font-bold text-white transition-opacity hover:opacity-90 active:scale-95"
                          style={{
                            backgroundColor: pickCategoryHardwareColor(game.categorySlug),
                          }}
                        >
                          {loc.categoryName}
                        </Link>
                      )}
                      {game.mobileFriendly && (
                        <span className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-signal/15 px-3 py-1 text-xs font-bold text-signal">
                          <DockIcon name="mobile" className="h-3.5 w-3.5" />
                          <span>{dict.detail.mobileAdapted}</span>
                        </span>
                      )}
                      <span className="inline-flex min-h-8 items-center rounded-lg bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                        {dict.orientations[game.orientation] || dict.orientations.any}
                      </span>
                    </div>

                    <h2 className="font-display mt-4 text-base font-extrabold text-foreground sm:text-lg">
                      {dict.detail.aboutHeading}
                    </h2>
                    <p className="mt-2 max-w-[82ch] break-words whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                      {loc.description || loc.tagline}
                    </p>

                    {loc.controlsHint && (
                      <div className="mt-5 rounded-xl border border-border bg-background p-3.5 sm:p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                            <DockIcon name="gamepad" className="h-4 w-4 text-primary" />
                            <span>{dict.detail.controlsHeading}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {game.inputModes.map((mode) => {
                              const iconName = INPUT_MODE_ICON[mode];
                              if (!iconName) return null;
                              return (
                                <span
                                  key={mode}
                                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
                                >
                                  <DockIcon name={iconName} className="h-3 w-3" />
                                  <span>{dict.inputs[mode]}</span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <p className="mt-2 break-words whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                          {loc.controlsHint}
                        </p>
                      </div>
                    )}

                    {/* Generated "how to play" tips — see lib/game-tips.ts */}
                    {gameTips.length > 0 && (
                      <div className="mt-4 rounded-xl border border-border bg-background p-3.5 sm:p-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                          <DockIcon name="star" filled className="h-4 w-4 text-amber" />
                          <span>{isZh ? '玩法要点' : 'How to Play: Key Tips'}</span>
                        </div>
                        <ul className="mt-2.5 space-y-2">
                          {gameTips.map((tip, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground sm:text-sm"
                            >
                              <DockIcon
                                name={tip.icon}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                              />
                              <span className="break-words">{tip.text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {loc.tags.length > 0 && (
                      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                        {loc.tags.map((tag) => (
                          <Link
                            key={tag}
                            href={localizePath(`/?tag=${encodeURIComponent(tag)}`)}
                            className="inline-flex min-h-8 items-center rounded-lg border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary active:scale-95"
                          >
                            #{tag}
                          </Link>
                        ))}
                      </div>
                    )}

                    {/* Hardware & Compatibility Specifications Grid */}
                    <div className="mt-6 border-t border-border pt-5">
                      <h2 className="font-display text-sm font-extrabold text-foreground sm:text-base">
                        {dict.detail.infoHeading}
                      </h2>
                      <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                        <div className="rounded-xl border border-border/80 bg-background/70 p-3">
                          <dt className="text-muted-foreground">{dict.detail.developer}</dt>
                          <dd className="mt-1 truncate font-semibold text-foreground">
                            {game.developer}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-border/80 bg-background/70 p-3">
                          <dt className="text-muted-foreground">{dict.detail.hostingMode}</dt>
                          <dd className="mt-1 truncate font-semibold text-foreground">
                            {game.sourceType === 'hosted'
                              ? dict.detail.hostingSandbox
                              : dict.detail.hostingExternal}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-border/80 bg-background/70 p-3">
                          <dt className="text-muted-foreground">
                            {isZh ? '设备兼容性' : 'Compatibility'}
                          </dt>
                          <dd className="mt-1 truncate font-semibold text-foreground">
                            {game.mobileFriendly
                              ? isZh
                                ? '桌面 + 手机触屏'
                                : 'Desktop + Touch'
                              : isZh
                                ? '桌面键鼠推荐'
                                : 'Desktop Web'}
                          </dd>
                        </div>
                        <div className="rounded-xl border border-border/80 bg-background/70 p-3">
                          <dt className="text-muted-foreground">
                            {isZh ? '安装与费用' : 'Access'}
                          </dt>
                          <dd className="mt-1 truncate font-semibold text-signal">
                            {isZh ? '免费 · 免下载即玩' : 'Free · Instant Play'}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Quick Start Guide */}
                    <div className="mt-6 border-t border-border pt-5">
                      <h2 className="font-display text-sm font-extrabold text-foreground sm:text-base">
                        {isZh ? `如何快速游玩《${loc.title}》` : `How to Play ${loc.title}`}
                      </h2>
                      <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        <li>
                          {isZh
                            ? '点击上方剧场画面直接载入游戏；手机端可点击「全屏开始游戏」解锁最佳视野。'
                            : 'Launch right in the game stage above—mobile players can tap Play Fullscreen for edge-to-edge gameplay.'}
                        </li>
                        <li>
                          {loc.controlsHint
                            ? loc.controlsHint
                            : isZh
                              ? `支持 ${(game.inputModes || []).map((m) => dict.inputs[m] || m).join(' / ')} 操控。`
                              : `Play using ${(game.inputModes || []).map((m) => dict.inputs[m] || m).join(', ')} controls.`}
                        </li>
                        <li>
                          {isZh
                            ? '随时点击星级给出评分，或点击「收藏」将游戏保存至首页个人书架。'
                            : 'Rate your session with the star bar or click Favorite to pin this game to your personal shelf.'}
                        </li>
                      </ol>
                    </div>

                    {/* Game FAQ Accordion (matches FAQPage JSON-LD) */}
                    {faqs.length > 0 && (
                      <div className="mt-6 border-t border-border pt-5">
                        <h2 className="font-display text-sm font-extrabold text-foreground sm:text-base">
                          {isZh ? '游戏常见问题 (FAQ)' : 'Game FAQ'}
                        </h2>
                        <div className="mt-3 space-y-2">
                          {faqs.map((item) => (
                            <details
                              key={item.q}
                              className="group rounded-xl border border-border/80 bg-background/80 px-4 py-2.5 text-xs sm:text-sm"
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
                    )}
                  </article>

                  {/* Policy-safe AdSense placement well below the interactive canvas */}
                  <AdSlot
                    enabled={Boolean(siteSettings?.adsenseEnabled && !isAnyFullscreen)}
                    clientId={siteSettings?.adsenseClientId}
                    slot={siteSettings?.adsenseSlotGameBottom}
                    format="horizontal"
                  />
                </div>

                {/* Right Discovery Rail: Widescreen Multi-Column Related Grid */}
                <aside
                  data-theater-block="true"
                  className="space-y-5 xl:col-span-3"
                  aria-label={dict.detail.relatedHeading}
                >
                  <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4">
                    <h2 className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-foreground">
                      <DockIcon name="grid" className="h-4 w-4 text-primary" />
                      <span>{dict.detail.relatedHeading}</span>
                    </h2>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-2 min-[2100px]:grid-cols-3">
                      {sidebarRailGames.map((item) => (
                        <GameCard
                          key={item.id}
                          game={item}
                          favorited={hydrated && isFavorite(item.slug)}
                          onToggleFavorite={toggleFavorite}
                        />
                      ))}
                    </div>
                  </div>

                  <AdSlot
                    enabled={Boolean(siteSettings?.adsenseEnabled && !isAnyFullscreen)}
                    clientId={siteSettings?.adsenseClientId}
                    slot={siteSettings?.adsenseSlotGameSidebar}
                    format="rectangle"
                    minHeightClass="min-h-[250px]"
                  />
                </aside>
              </div>
            )}

            <PortalFooter categories={categories} />
          </div>
        </main>
      </div>

      {!immersiveFullscreen && (
        <MobileBottomNav
          activeCategory={game?.categorySlug ?? 'all'}
          savedCount={hydrated ? favorites.length : 0}
          onOpenCategories={() => setMobileSidebarOpen(true)}
        />
      )}
    </div>
  );
}
