'use client';

import { useCallback, useEffect, useState } from 'react';

import { trackEvent } from './analytics';

const RECENT_KEY = 'playdock_recent_games_v2';
const FAVORITES_KEY = 'playdock_favorite_games_v2';
const SYNC_EVENT = 'playdock-player-store-sync';

export interface RecentEntry {
  slug: string;
  lastPlayedAt: number;
  times: number;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function usePlayerStore() {
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const sync = useCallback(() => {
    setRecent(readJson<RecentEntry[]>(RECENT_KEY, []));
    setFavorites(readJson<string[]>(FAVORITES_KEY, []));
  }, []);

  useEffect(() => {
    sync();
    setHydrated(true);
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [sync]);

  const recordRecentPlay = useCallback((slug: string) => {
    if (!slug) return;
    const current = readJson<RecentEntry[]>(RECENT_KEY, []);
    const existing = current.find((item) => item.slug === slug);
    const next: RecentEntry[] = [
      {
        slug,
        lastPlayedAt: Date.now(),
        times: existing ? existing.times + 1 : 1,
      },
      ...current.filter((item) => item.slug !== slug),
    ].slice(0, 16);
    writeJson(RECENT_KEY, next);
  }, []);

  const toggleFavorite = useCallback((slug: string): boolean => {
    const current = readJson<string[]>(FAVORITES_KEY, []);
    const exists = current.includes(slug);
    const next = exists ? current.filter((s) => s !== slug) : [slug, ...current].slice(0, 48);
    writeJson(FAVORITES_KEY, next);
    trackEvent(exists ? 'favorite_remove' : 'favorite_add', {
      game_slug: slug,
      favorites_total: next.length,
    });
    return !exists;
  }, []);

  const clearRecent = useCallback(() => {
    writeJson(RECENT_KEY, []);
  }, []);

  const isFavorite = useCallback((slug: string) => favorites.includes(slug), [favorites]);

  return {
    hydrated,
    recent,
    favorites,
    isFavorite,
    recordRecentPlay,
    toggleFavorite,
    clearRecent,
  };
}
