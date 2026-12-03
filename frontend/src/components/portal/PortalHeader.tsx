'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import gsap from 'gsap';
import type { Game } from '@/lib/types';
import { api } from '@/lib/api';
import { usePlayerStore } from '@/lib/player-store';
import { localizeGame } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon, PlayDockLogoMark } from '@/components/icons/PlayDockIcons';
import { ThemeToggle } from './ThemeToggle';
import { LanguageToggle } from './LanguageToggle';

interface PortalHeaderProps {
  searchQuery?: string;
  sidebarCollapsed?: boolean;
  onSearchChange?: (value: string) => void;
  onJumpFavorites?: () => void;
  onToggleSidebar?: () => void;
}

export function PortalHeader({
  searchQuery,
  sidebarCollapsed = false,
  onSearchChange,
  onJumpFavorites,
  onToggleSidebar,
}: PortalHeaderProps) {
  const router = useRouter();
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const logoWrapRef = useRef<HTMLAnchorElement>(null);
  const randomBtnRef = useRef<HTMLButtonElement>(null);

  const { favorites, hydrated } = usePlayerStore();
  const { locale, dict } = useI18n();
  const isZh = locale === 'zh';

  const [mobileSearchOpen, setMobileSearchOpen] = useState(Boolean(searchQuery));
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdResults, setCmdResults] = useState<Game[]>([]);
  const [cmdLoading, setCmdLoading] = useState(false);
  const [randomBusy, setRandomBusy] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const controlled = onSearchChange !== undefined;

  useEffect(() => {
    setIsFinePointer(window.matchMedia('(pointer: fine)').matches);
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchQuery) {
      setMobileSearchOpen(true);
    }
  }, [searchQuery]);

  // GSAP magnetic pull on the primary "Random Launch" trigger button
  useEffect(() => {
    const el = randomBtnRef.current;
    if (!el) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference) and (pointer: fine)', () => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.3, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.3, ease: 'power3.out' });

      const onMove = (e: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.2;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2;
        xTo(dx);
        yTo(dy);
      };
      const onLeave = () => {
        xTo(0);
        yTo(0);
      };

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
      return () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
      };
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (
        e.key === '/' &&
        !cmdOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        desktopInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (cmdOpen) setCmdOpen(false);
        else if (mobileSearchOpen && !searchQuery) setMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen, mobileSearchOpen, searchQuery]);

  useEffect(() => {
    if (!cmdOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let active = true;
    setCmdLoading(true);
    const t = window.setTimeout(() => {
      api
        .listPublicGames({ q: cmdQuery.trim() || undefined, page: 1, pageSize: 10 })
        .then((res) => {
          if (active) setCmdResults(res.items);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setCmdLoading(false);
        });
    }, 120);

    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [cmdOpen, cmdQuery]);

  function handleLogoHover(entering: boolean) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cartridge = logoWrapRef.current?.querySelector('.pd-logo-cartridge');
    const led = logoWrapRef.current?.querySelector('.pd-logo-led');
    if (cartridge) {
      gsap.to(cartridge, {
        y: entering ? 1.8 : 0,
        duration: 0.22,
        ease: 'power2.out',
      });
    }
    if (led) {
      gsap.to(led, {
        scale: entering ? 1.45 : 1,
        transformOrigin: 'center center',
        duration: 0.25,
        ease: 'power2.out',
      });
    }
  }

  function handleSearchCommit(next: string) {
    if (controlled) {
      onSearchChange(next);
    } else {
      router.push(next.trim() ? `/?q=${encodeURIComponent(next.trim())}` : '/');
    }
  }

  function toggleMobileSearch() {
    setMobileSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => mobileInputRef.current?.focus());
      }
      return next;
    });
  }

  async function handleRandomLaunch() {
    if (randomBusy) return;
    setRandomBusy(true);
    try {
      const res = await api.listPublicGames({ page: 1, pageSize: 36, sort: 'popular' });
      if (res.items.length > 0) {
        const pick = res.items[Math.floor(Math.random() * res.items.length)];
        router.push(`/games/${pick.slug}`);
      }
    } catch {
      // ignore
    } finally {
      setRandomBusy(false);
    }
  }

  const toggleLabel = sidebarCollapsed
    ? isZh
      ? '展开侧边导航'
      : 'Expand navigation'
    : isZh
      ? '收起侧边导航'
      : 'Collapse navigation';

  return (
    <>
      <header
        className={`pt-safe sticky top-0 z-30 transition-[background-color,border-color,box-shadow] duration-200 ${
          scrolled
            ? 'border-b border-border/70 bg-background/90 shadow-[0_8px_28px_rgba(0,0,0,0.22)] backdrop-blur-xl'
            : 'border-b border-transparent bg-background/75 backdrop-blur-md'
        }`}
      >
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-4 lg:px-5">
          {/* 1. Left: Single Canonical Sidebar Toggle + PlayDock Brand */}
          <div className="flex shrink-0 items-center gap-2">
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                aria-expanded={!sidebarCollapsed}
                aria-label={toggleLabel}
                title={toggleLabel}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card hover:text-foreground active:scale-95"
              >
                <DockIcon
                  name="sidebar-toggle"
                  className={`h-[19px] w-[19px] transition-colors ${
                    !sidebarCollapsed ? 'lg:text-foreground' : ''
                  }`}
                />
              </button>
            )}

            <Link
              ref={logoWrapRef}
              href="/"
              onMouseEnter={() => handleLogoHover(true)}
              onMouseLeave={() => handleLogoHover(false)}
              className="group flex items-center gap-2.5 rounded-xl py-1 pr-2 text-foreground"
            >
              <PlayDockLogoMark
                className="h-8 w-8 sm:h-9 sm:w-9"
                cartridgeClassName="pd-logo-cartridge"
                ledClassName="pd-logo-led"
              />
              <div className="flex items-baseline gap-1.5">
                <span
                  translate="no"
                  className="font-display text-base font-extrabold tracking-tight text-foreground sm:text-lg"
                >
                  PlayDock
                </span>
                <span className="hidden rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary sm:inline-block">
                  {isZh ? '游舱' : 'DECK'}
                </span>
              </div>
            </Link>
          </div>

          {/* 2. Center: Clean Widescreen Search Input (md+) */}
          <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!controlled && desktopInputRef.current) {
                  handleSearchCommit(desktopInputRef.current.value);
                }
              }}
              className="relative w-full max-w-lg lg:max-w-xl"
              role="search"
            >
              <label htmlFor="portal-search-desktop" className="sr-only">
                {dict.nav.searchAria}
              </label>
              <DockIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={desktopInputRef}
                id="portal-search-desktop"
                name="q"
                type="search"
                autoComplete="off"
                value={controlled ? (searchQuery ?? '') : undefined}
                onChange={(e) => {
                  if (controlled) onSearchChange(e.target.value);
                }}
                placeholder={dict.nav.searchPlaceholder}
                className="h-10 w-full rounded-xl border border-border/80 bg-card/85 pr-20 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] focus:border-primary focus:bg-card focus:outline-none"
              />
              <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
                {controlled && searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label={dict.nav.clearSearch}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <DockIcon name="close" className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  aria-label={dict.nav.openCommand}
                  className="inline-flex h-6 items-center rounded-md border border-b-2 border-border bg-secondary/90 px-2 font-mono text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  ⌘&nbsp;K
                </button>
              </div>
            </form>
          </div>

          {/* 3. Right Utility Cluster */}
          <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Player utilities">
            {/* Mobile Search Trigger (< md) */}
            <button
              type="button"
              onClick={toggleMobileSearch}
              aria-expanded={mobileSearchOpen}
              aria-controls="portal-mobile-search-panel"
              aria-label={dict.nav.searchAria}
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors active:scale-95 md:hidden ${
                mobileSearchOpen || searchQuery
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-card text-foreground hover:border-primary'
              }`}
            >
              <DockIcon name="search" className="h-4 w-4" />
              {Boolean(searchQuery) && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary"
                />
              )}
            </button>

            {onJumpFavorites && (
              <button
                type="button"
                onClick={onJumpFavorites}
                aria-label={dict.nav.favorites}
                className="hidden h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:border-primary lg:inline-flex"
              >
                <DockIcon
                  name="saved"
                  filled={hydrated && favorites.length > 0}
                  className={`h-4 w-4 ${
                    hydrated && favorites.length > 0 ? 'text-primary' : 'text-muted-foreground'
                  }`}
                />
                <span>{dict.nav.favorites}</span>
                {hydrated && favorites.length > 0 && (
                  <span className="rounded-sm bg-primary px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-white">
                    {favorites.length}
                  </span>
                )}
              </button>
            )}

            <LanguageToggle />
            <ThemeToggle />

            <button
              ref={randomBtnRef}
              type="button"
              disabled={randomBusy}
              onClick={handleRandomLaunch}
              aria-label={isZh ? '随机开一局游戏' : 'Launch a random game'}
              title={isZh ? '随机开一局游戏' : 'Launch a random game'}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-extrabold text-primary-foreground shadow-[0_2px_10px_rgba(255,107,26,0.25)] transition-[background-color,opacity] hover:bg-[#FF7D33] active:scale-95 disabled:opacity-60 sm:px-3.5"
            >
              <DockIcon name="cat-reflex" className="h-4 w-4" />
              <span className="hidden sm:inline">{isZh ? '随机开玩' : 'Surprise'}</span>
            </button>
          </nav>
        </div>

        {/* Expandable Mobile Search Bar (< md) */}
        {mobileSearchOpen && (
          <div
            id="portal-mobile-search-panel"
            className="border-t border-border/60 bg-background/95 px-3 py-2.5 md:hidden"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!controlled && mobileInputRef.current) {
                  handleSearchCommit(mobileInputRef.current.value);
                }
                mobileInputRef.current?.blur();
              }}
              className="relative flex items-center gap-2"
              role="search"
            >
              <div className="relative flex-1">
                <label htmlFor="portal-search-mobile" className="sr-only">
                  {dict.nav.searchAria}
                </label>
                <DockIcon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  ref={mobileInputRef}
                  id="portal-search-mobile"
                  name="q"
                  type="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  value={controlled ? (searchQuery ?? '') : undefined}
                  onChange={(e) => {
                    if (controlled) onSearchChange(e.target.value);
                  }}
                  placeholder={dict.nav.searchPlaceholder}
                  className="h-11 w-full rounded-xl border border-border bg-card pr-10 pl-10 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
                {controlled && searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label={dict.nav.clearSearch}
                    className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <DockIcon name="close" className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setCmdOpen(true);
                }}
                aria-label={dict.nav.openCommand}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-foreground active:scale-95"
              >
                <DockIcon name="newest" className="h-3.5 w-3.5 text-primary" />
                <span>{isZh ? '快搜' : 'Quick'}</span>
              </button>
            </form>
          </div>
        )}
      </header>

      {cmdOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={dict.nav.openCommand}
          className="fixed inset-0 z-50 flex items-start justify-center overscroll-contain bg-black/75 px-3 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-xs sm:px-4 sm:pt-[12vh]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
        >
          <Command
            shouldFilter={false}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl"
          >
            <div className="flex items-center border-b border-border px-3.5 sm:px-4">
              <DockIcon name="search" className="mr-2.5 h-4 w-4 text-primary" />
              <Command.Input
                autoFocus={isFinePointer}
                value={cmdQuery}
                onValueChange={setCmdQuery}
                placeholder={dict.command.placeholder}
                className="h-12 w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                aria-label={dict.command.close}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <DockIcon name="close" className="h-4 w-4" />
              </button>
            </div>
            <Command.List className="max-h-[68dvh] overflow-y-auto overscroll-contain p-2 sm:max-h-80">
              {cmdLoading ? (
                <div aria-live="polite" className="py-8 text-center text-xs text-muted-foreground">
                  {dict.command.loading}
                </div>
              ) : cmdResults.length === 0 ? (
                <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
                  {dict.command.empty}
                </Command.Empty>
              ) : (
                <Command.Group heading={dict.command.groupHeading}>
                  {cmdResults.map((game) => {
                    const loc = localizeGame(game, locale);
                    return (
                      <Command.Item
                        key={game.id}
                        value={game.slug}
                        onSelect={() => {
                          setCmdOpen(false);
                          router.push(`/games/${game.slug}`);
                        }}
                        className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm aria-selected:bg-secondary"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={game.coverUrl}
                            alt=""
                            width={64}
                            height={36}
                            loading="lazy"
                            className="h-9 w-16 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-foreground">{loc.title}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {loc.categoryName || dict.command.uncategorized} · {game.developer}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {game.mobileFriendly && (
                            <DockIcon name="mobile" className="h-3.5 w-3.5 text-signal" />
                          )}
                          <DockIcon name="play" filled className="h-3.5 w-3.5 text-primary" />
                        </div>
                      </Command.Item>
                    );
                  })}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </div>
      )}
    </>
  );
}
