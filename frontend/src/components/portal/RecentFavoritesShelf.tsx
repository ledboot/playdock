'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Game } from '@/lib/types';
import { api } from '@/lib/api';
import { AnimatedTabs } from '@/components/ui/animated-tabs';
import type { RecentEntry } from '@/lib/player-store';
import { localizeGame } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';

interface RecentFavoritesShelfProps {
  recent: RecentEntry[];
  favorites: string[];
  activeTab: 'recent' | 'favorites';
  onTabChange: (tab: 'recent' | 'favorites') => void;
  onClearRecent: () => void;
  onToggleFavorite: (slug: string) => boolean;
}

export function RecentFavoritesShelf({
  recent,
  favorites,
  activeTab,
  onTabChange,
  onClearRecent,
  onToggleFavorite,
}: RecentFavoritesShelfProps) {
  const { locale, dict, localizePath } = useI18n();
  const [recentGames, setRecentGames] = useState<Game[]>([]);
  const [favoriteGames, setFavoriteGames] = useState<Game[]>([]);

  const recentKey = recent.map((r) => r.slug).join(',');
  const favKey = favorites.join(',');

  useEffect(() => {
    if (!recentKey) {
      setRecentGames([]);
      return;
    }
    api
      .getGamesBySlugs(recentKey.split(','))
      .then((res) => setRecentGames(res.items))
      .catch(() => {});
  }, [recentKey]);

  useEffect(() => {
    if (!favKey) {
      setFavoriteGames([]);
      return;
    }
    api
      .getGamesBySlugs(favKey.split(','))
      .then((res) => setFavoriteGames(res.items))
      .catch(() => {});
  }, [favKey]);

  if (recent.length === 0 && favorites.length === 0) {
    return null;
  }

  const list = activeTab === 'recent' ? recentGames : favoriteGames;

  return (
    <section
      id="player-shelf"
      aria-label={dict.shelf.recentTab}
      className="mb-7 scroll-mt-20 rounded-2xl border border-border bg-card p-3.5 sm:mb-8 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <AnimatedTabs
          layoutId="player-shelf-tabs"
          size="sm"
          value={activeTab}
          onChange={onTabChange}
          tabs={[
            {
              value: 'recent',
              label: dict.shelf.recentTab,
              count: recentGames.length,
              icon: <DockIcon name="clock" className="h-3.5 w-3.5" />,
            },
            {
              value: 'favorites',
              label: dict.shelf.favoritesTab,
              count: favoriteGames.length,
              icon: <DockIcon name="saved" filled={activeTab === 'favorites'} className="h-3.5 w-3.5" />,
            },
          ]}
        />

        {activeTab === 'recent' && recentGames.length > 0 && (
          <button
            type="button"
            onClick={onClearRecent}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive"
          >
            <DockIcon name="trash" className="h-3.5 w-3.5" />
            <span>{dict.shelf.clearRecent}</span>
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <p className="mt-3 py-4 text-center text-xs text-muted-foreground">
          {activeTab === 'recent' ? dict.shelf.emptyRecent : dict.shelf.emptyFavorites}
        </p>
      ) : (
        <div className="no-scrollbar mt-3.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 sm:gap-3">
          {list.map((game) => {
            const loc = localizeGame(game, locale);
            return (
              <Link
                key={game.id}
                href={localizePath(`/games/${game.slug}`)}
                className="group relative flex w-56 shrink-0 snap-start items-center gap-3 rounded-xl border border-border bg-background p-2.5 transition-colors hover:border-primary active:scale-[0.98] sm:w-64"
              >
                <img
                  src={game.coverUrl}
                  alt={loc.title}
                  width={64}
                  height={48}
                  loading="lazy"
                  className="h-12 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                    {loc.title}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {loc.categoryName || dict.home.featuredFallback}
                  </div>
                </div>
                {activeTab === 'favorites' ? (
                  <button
                    type="button"
                    aria-label={`${dict.detail.favorited} ${loc.title}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleFavorite(game.slug);
                    }}
                    className="-m-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-muted"
                  >
                    <DockIcon name="saved" filled className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
                    <DockIcon name="play" filled className="ml-0.5 h-3 w-3" />
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
