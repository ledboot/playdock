'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import type { Category } from '@/lib/types';
import { localizeCategory } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import {
  DockIcon,
  PlayDockLogoMark,
  pickCategoryDockIcon,
  pickCategoryHardwareColor,
  type DockIconName,
} from '@/components/icons/PlayDockIcons';

export type QuickFeedMode = 'home' | 'trending' | 'newest' | 'mobile' | 'gamedist' | 'originals';

export { pickCategoryDockIcon };

interface CrazySidebarProps {
  categories: Category[];
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeFeed?: QuickFeedMode;
  activeCategory?: string;
  onSelectFeed?: (mode: QuickFeedMode) => void;
  onSelectCategory?: (slug: string) => void;
}

export function CrazySidebar({
  categories,
  collapsed,
  mobileOpen,
  onCloseMobile,
  activeFeed = 'home',
  activeCategory = 'all',
  onSelectFeed,
  onSelectCategory,
}: CrazySidebarProps) {
  const { locale, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const desktopListRef = useRef<HTMLDivElement>(null);
  const laserRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  // GSAP sliding active indicator along the seamless left spine
  useEffect(() => {
    const container = desktopListRef.current;
    const laser = laserRef.current;
    if (!container || !laser) return;

    const activeEl = container.querySelector<HTMLElement>('[data-dock-active="true"]');
    if (!activeEl) {
      gsap.set(laser, { opacity: 0 });
      return;
    }

    const offsetTop = activeEl.offsetTop + 9;
    const height = Math.max(16, activeEl.offsetHeight - 18);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(laser, { y: offsetTop, height, opacity: 1 });
    } else {
      gsap.to(laser, {
        y: offsetTop,
        height,
        opacity: 1,
        duration: 0.26,
        ease: 'power3.out',
      });
    }
  }, [activeFeed, activeCategory, collapsed, categories.length]);

  const quickItems: Array<{
    id: QuickFeedMode;
    label: string;
    href: string;
    icon: DockIconName;
    accentColor: string;
  }> = [
    { id: 'home', label: isZh ? '首页精选' : 'Home', href: '/', icon: 'dock-home', accentColor: '#FF6B1A' },
    { id: 'trending', label: isZh ? '热门飙升' : 'Trending', href: '/?feed=trending', icon: 'trending', accentColor: '#FFB020' },
    { id: 'newest', label: isZh ? '新游入舱' : 'New Releases', href: '/?feed=newest', icon: 'newest', accentColor: '#14C8B0' },
    { id: 'mobile', label: isZh ? '掌机触屏' : 'Touch Ready', href: '/?feed=mobile', icon: 'mobile', accentColor: '#38BDF8' },
    { id: 'gamedist', label: isZh ? 'GD 正版库' : 'GD Catalog', href: '/?feed=gamedist', icon: 'gd-globe', accentColor: '#22C55E' },
    { id: 'originals', label: isZh ? '自研街机' : 'Originals', href: '/?feed=originals', icon: 'originals', accentColor: '#FB923C' },
  ];

  const totalPublished = categories.reduce((sum, c) => sum + (c.publishedCount || 0), 0);

  const renderContent = (forceExpanded: boolean, attachLaser = false) => {
    const isSlim = collapsed && !forceExpanded;
    const rowPad = forceExpanded ? 'min-h-11 py-2.5' : 'h-10';

    return (
      <div
        className={`no-scrollbar flex h-full flex-col justify-between overflow-y-auto overscroll-contain ${
          forceExpanded ? 'px-3 py-3' : isSlim ? 'px-2 pt-3 pb-4' : 'pl-3 pr-1.5 pt-3 pb-4'
        }`}
      >
        <div ref={attachLaser ? desktopListRef : undefined} className="relative">
          {attachLaser && (
            <span
              ref={laserRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 z-10 w-[3px] rounded-r-full bg-primary opacity-0 shadow-[0_0_8px_rgba(255,107,26,0.65)]"
            />
          )}

          {/* Primary Discovery Spine */}
          <div className="space-y-0.5">
            {quickItems.map((item) => {
              const isActive = activeCategory === 'all' && activeFeed === item.id;
              const cls = `group relative flex w-full items-center gap-3 rounded-xl px-3 ${rowPad} text-[13.5px] font-semibold transition-colors ${
                isActive
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:bg-card/65 hover:text-foreground'
              } ${isSlim ? 'justify-center px-0' : ''}`;

              const iconNode = (
                <DockIcon
                  name={item.icon}
                  filled={isActive}
                  className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105"
                  style={{ color: isActive ? '#FF6B1A' : item.accentColor }}
                />
              );

              if (onSelectFeed) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-dock-active={isActive ? 'true' : undefined}
                    aria-label={isSlim ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    title={isSlim ? item.label : undefined}
                    onClick={() => {
                      onSelectFeed(item.id);
                      onCloseMobile();
                    }}
                    className={cls}
                  >
                    {iconNode}
                    {!isSlim && <span className="truncate">{item.label}</span>}
                  </button>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={localizePath(item.href)}
                  data-dock-active={isActive ? 'true' : undefined}
                  aria-label={isSlim ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  title={isSlim ? item.label : undefined}
                  onClick={onCloseMobile}
                  className={cls}
                >
                  {iconNode}
                  {!isSlim && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>

          {/* Subtle Hairline Divider */}
          <div className="mx-2.5 my-3 h-px bg-border/55" aria-hidden="true" />

          {/* Genre Channels */}
          <div>
            {!isSlim && (
              <div className="mb-1.5 flex items-center justify-between px-3 text-[11px] font-semibold text-muted-foreground/85">
                <span>{isZh ? '游戏分类' : 'Categories'}</span>
                {totalPublished > 0 && (
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {totalPublished}
                  </span>
                )}
              </div>
            )}

            <div className="space-y-0.5">
              {categories.map((cat) => {
                const iconName = pickCategoryDockIcon(cat.slug);
                const hwColor = pickCategoryHardwareColor(cat.slug);
                const loc = localizeCategory(cat, locale);
                const isActive = activeCategory === cat.slug;
                const cls = `group relative flex w-full items-center justify-between gap-2 rounded-xl px-3 ${
                  forceExpanded ? 'min-h-11 py-2.5' : 'h-9'
                } text-[13.5px] font-medium transition-colors ${
                  isActive
                    ? 'bg-card font-bold text-foreground shadow-xs ring-1 ring-border/75'
                    : 'text-muted-foreground hover:bg-card/65 hover:text-foreground'
                } ${isSlim ? 'justify-center px-0' : ''}`;

                const inner = (
                  <>
                    <span className="flex min-w-0 items-center gap-3">
                      <DockIcon
                        name={iconName}
                        className="h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-hover:scale-105"
                        style={{ color: isActive ? '#FF6B1A' : hwColor }}
                      />
                      {!isSlim && <span className="truncate">{loc.name}</span>}
                    </span>
                    {!isSlim && cat.publishedCount > 0 && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'font-bold text-primary' : 'text-muted-foreground/75'
                        }`}
                      >
                        {cat.publishedCount}
                      </span>
                    )}
                  </>
                );

                if (onSelectCategory) {
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-dock-active={isActive ? 'true' : undefined}
                      aria-label={isSlim ? loc.name : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      title={isSlim ? loc.name : undefined}
                      onClick={() => {
                        onSelectCategory(cat.slug);
                        onCloseMobile();
                      }}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                }

                return (
                  <Link
                    key={cat.id}
                    href={localizePath(`/category/${encodeURIComponent(cat.slug)}`)}
                    data-dock-active={isActive ? 'true' : undefined}
                    aria-label={isSlim ? loc.name : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    title={isSlim ? loc.name : undefined}
                    onClick={onCloseMobile}
                    className={cls}
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quiet Inline Sandbox Telemetry (No Box Border, No Admin Link) */}
        <div className="pb-safe mt-4 pt-2">
          {isSlim ? (
            <div
              title={isZh ? '跨源安全沙箱已就绪' : 'Sandbox Ready'}
              className="mx-auto flex h-8 w-8 items-center justify-center"
            >
              <span className="h-2 w-2 rounded-full bg-signal shadow-[0_0_8px_#14C8B0]" />
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 text-[11px] text-muted-foreground/80">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal shadow-[0_0_6px_#14C8B0]" />
              <span className="truncate">
                {isZh ? '隔离沙箱 · 免装即玩' : 'Sandboxed · Instant Play'}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Seamless Left Navigation Spine (shares background canvas with Main Content!) */}
      <aside
        aria-label={isZh ? '游戏频道导航' : 'Game channels'}
        className={`relative hidden shrink-0 transition-[width] duration-200 ease-out after:pointer-events-none after:absolute after:top-8 after:right-0 after:bottom-16 after:w-px after:bg-gradient-to-b after:from-transparent after:via-border/45 after:to-transparent lg:block ${
          collapsed ? 'w-[64px]' : 'w-52'
        }`}
      >
        <div className="sticky top-16 h-[calc(100dvh-4rem)]">{renderContent(false, true)}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? '游戏分类导航菜单' : 'Channel navigation drawer'}
          className="fixed inset-0 z-50 flex overscroll-contain bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="pt-safe flex h-[100dvh] w-[min(17.5rem,82vw)] flex-col border-r border-border bg-background shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-border/70 px-4">
              <div className="flex items-center gap-2.5">
                <PlayDockLogoMark className="h-8 w-8" />
                <span translate="no" className="font-display text-base font-extrabold text-foreground">
                  PlayDock
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={isZh ? '关闭导航菜单' : 'Close sidebar'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground active:scale-95"
              >
                <DockIcon name="close" className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">{renderContent(true, false)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
