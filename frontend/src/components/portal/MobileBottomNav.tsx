'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon, type DockIconName } from '@/components/icons/PlayDockIcons';
import type { QuickFeedMode } from './CrazySidebar';

interface MobileBottomNavProps {
  activeFeed?: QuickFeedMode;
  activeCategory?: string;
  savedCount?: number;
  onSelectFeed?: (mode: QuickFeedMode) => void;
  onOpenCategories: () => void;
  onJumpSaved?: () => void;
}

export function MobileBottomNav({
  activeFeed = 'home',
  activeCategory = 'all',
  savedCount = 0,
  onSelectFeed,
  onOpenCategories,
  onJumpSaved,
}: MobileBottomNavProps) {
  const { locale, localizePath } = useI18n();
  const isZh = locale === 'zh';

  const items: Array<{
    key: string;
    label: string;
    icon: DockIconName;
    active: boolean;
    href?: string;
    onClick?: () => void;
    badge?: number;
  }> = [
    {
      key: 'home',
      label: isZh ? '游舱' : 'Deck',
      icon: 'dock-home',
      active: activeCategory === 'all' && activeFeed === 'home',
      href: onSelectFeed ? undefined : '/',
      onClick: onSelectFeed ? () => onSelectFeed('home') : undefined,
    },
    {
      key: 'trending',
      label: isZh ? '热榜' : 'Hot',
      icon: 'trending',
      active: activeCategory === 'all' && activeFeed === 'trending',
      href: onSelectFeed ? undefined : '/?feed=trending',
      onClick: onSelectFeed ? () => onSelectFeed('trending') : undefined,
    },
    {
      key: 'mobile',
      label: isZh ? '掌机玩' : 'Touch',
      icon: 'mobile',
      active: activeCategory === 'all' && activeFeed === 'mobile',
      href: onSelectFeed ? undefined : '/?feed=mobile',
      onClick: onSelectFeed ? () => onSelectFeed('mobile') : undefined,
    },
    {
      key: 'categories',
      label: isZh ? '频道' : 'Channels',
      icon: 'grid',
      active: activeCategory !== 'all',
      onClick: onOpenCategories,
    },
    {
      key: 'saved',
      label: isZh ? '收藏' : 'Saved',
      icon: 'saved',
      active: false,
      href: onJumpSaved ? undefined : '/#player-shelf',
      onClick: onJumpSaved,
      badge: savedCount > 0 ? savedCount : undefined,
    },
  ];

  return (
    <nav
      aria-label={isZh ? '移动端底部导航' : 'Mobile bottom navigation'}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-sidebar/95 backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid h-14 max-w-lg grid-cols-5 px-1.5">
        {items.map((item) => {
          const inner = (
            <>
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-[3px] w-7 -translate-x-1/2 bg-primary"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <DockIcon
                  name={item.icon}
                  filled={item.active}
                  className={`h-[19px] w-[19px] transition-colors ${
                    item.active ? 'text-primary' : 'text-muted-foreground'
                  }`}
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 inline-flex h-4 min-w-4 items-center justify-center rounded-sm bg-primary px-1 text-[10px] font-extrabold tabular-nums text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`mt-0.5 truncate text-[11px] leading-tight font-semibold ${
                  item.active ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {item.label}
              </span>
            </>
          );

          const baseCls =
            'relative flex min-h-11 flex-col items-center justify-center rounded-lg px-1 transition-transform active:scale-95';

          if (item.href) {
            return (
              <Link
                key={item.key}
                href={localizePath(item.href)}
                aria-current={item.active ? 'page' : undefined}
                className={baseCls}
              >
                {inner}
              </Link>
            );
          }

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={baseCls}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
